import { getSkillCeiling } from './mastery'
import { getHelpDesk, isClientAccount } from './accounts'
import {
  DAYS_PER_YEAR,
  EVENT_LEAD_DAYS,
  EVENT_MAX_STRENGTH,
  EVENT_MIN_STRENGTH,
  MIN_SKILL,
  RUMOUR_APPEAL,
  RUMOURS_PER_YEAR,
  TICKS_PER_DAY,
} from '../data/config'
import { EVENTS } from '../data/events'
import { EARLY_NEWS_CHANCE } from '../data/skillCurves'
import type {
  AccountId,
  EventTarget,
  GameModifiers,
  GameState,
  NewsTip,
  StaffMember,
  StaffSkills,
  StockDefinition,
  TipRecord,
  TipsState,
} from '../types/game'
import { getDigging } from './advice'
import { decide, judge, readCurve } from './decision'
import { getPersonModifiers } from './person'
import {
  getEventDefinition,
  getPossibleTargets,
  getTargetId,
  getWholeMove,
  isSameTarget,
} from './events'
import { getHomeEdge } from './homes'
import { record } from './journal'
import { rollMoment } from './moments'
import { getMarket } from './listings'
import { nextUniform } from './rng'
import { getOutput, isWorking } from './staffMember'
import { capChance } from './stacking'
import { onlyOn } from './switches'
import { canDo } from './staffTasks'

/**
 * Analysts who follow the news. The world decides an event some days before it
 * happens. Skill only decides who hears of it early, how well they judge its
 * strength, and who believes a rumour that is not true. Traders of the same
 * account use what the analysts say.
 */

export const createTips = (seed: number): TipsState => ({
  // Mixed, so that tips do not follow the same numbers as the market.
  rngState: (seed ^ 0x6c8e9cf5) >>> 0,
  tips: [],
  records: {},
})

/** What counts when someone follows the news. Weights sum to 1. */
const NEWS_SKILLS: StaffSkills = { research: 0.6, macroModeling: 0.4 }

/** Whoever watches everything misses more than someone with one field. */
const EARLY_NEWS_REACH = { macro: 0.4, sector: 1, ticker: 1.5 } as const

export function getNewsSkill(member: StaffMember): number {
  let skill = 0
  for (const [key, weight] of Object.entries(NEWS_SKILLS)) {
    skill += weight * (member.skills[key as keyof StaffSkills] ?? 0)
  }
  return Math.min(getSkillCeiling(member), Math.max(MIN_SKILL, skill * getOutput(member) * getPersonModifiers(member).newsMult))
}

/** Chance per market day to hear of a story in their field before everyone else does. */
export const getEarlyNewsChance = (state: GameState, analyst: StaffMember): number =>
  capChance(readCurve(EARLY_NEWS_CHANCE, getNewsSkill(analyst)) * EARLY_NEWS_REACH[analyst.assignment.scope] * getDigging(state, analyst))

function follows(state: GameState, { assignment }: StaffMember, target: EventTarget): boolean {
  if (assignment.scope === 'macro') return true
  if (target.reach === 'market') return false
  if (assignment.scope === 'ticker') {
    return target.reach === 'company' && target.assetId === assignment.assetId
  }
  const sector =
    target.reach === 'sector' ? target.sector : getMarket(state).byId.get(target.assetId)?.sector
  return sector === assignment.sector
}

interface Story {
  id: number
  eventId: string
  target: EventTarget
  strength: number
  isPublic: boolean
}

/** What runs now, and what starts so soon that someone could know. */
function getStories({ events, tick }: GameState): Story[] {
  const horizon = tick + EVENT_LEAD_DAYS * TICKS_PER_DAY
  return [
    ...events.active.map((event) => ({ ...event, isPublic: true })),
    ...events.upcoming
      .filter((event) => event.startTick <= horizon)
      .map((event) => ({ ...event, isPublic: false })),
  ].filter((event) => getEventDefinition(event.eventId))
}

/** Once per market day: old tips turn out true or false, and new ones come in. */
export function followNews(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const analysts = state.staff.filter((m) => canDo(m, 'earlyNews') && isWorking(m))
  if (analysts.length === 0 && state.tips.tips.length === 0) return state
  const stories = getStories(state)
  return spreadRumour(hearNews(settleTips(state, stories), analysts, stories), analysts, stories)
}

function addToRecord(
  records: TipsState['records'],
  id: string,
  key: keyof TipRecord,
): TipsState['records'] {
  const old = records[id] ?? { right: 0, wrong: 0 }
  return { ...records, [id]: { ...old, [key]: old[key] + 1 } }
}

function settleTips(state: GameState, stories: readonly Story[]): GameState {
  let { records } = state.tips
  let next = state
  const team = new Set(state.staff.map(({ id }) => id))
  const tips = state.tips.tips.flatMap((tip): NewsTip[] => {
    if (!team.has(tip.analystId)) return []
    if (tip.storyId === null) {
      if (tip.dueTick > state.tick) return [tip]
      records = addToRecord(records, tip.analystId, 'wrong')
      next = record(next, {
        kind: 'falseRumour',
        subjectId: tip.eventId,
        label: `Only a rumour: ${getEventDefinition(tip.eventId)?.name ?? tip.eventId}`,
        targetId: getTargetId(tip.target),
      })
      return []
    }
    const story = stories.find(({ id }) => id === tip.storyId)
    if (!story) return []
    if (tip.isPublic || !story.isPublic) return [tip]
    records = addToRecord(records, tip.analystId, 'right')
    return [{ ...tip, isPublic: true }]
  })
  records = Object.fromEntries(Object.entries(records).filter(([id]) => team.has(id)))
  return { ...next, tips: { ...state.tips, tips, records } }
}

/** What someone thinks of a story, by their skill. */
function createTip(
  state: GameState,
  rngState: number,
  analyst: StaffMember,
  story: Omit<Story, 'id'>,
  origin: Pick<NewsTip, 'storyId' | 'dueTick'>,
  isFirstHand = false,
): { rngState: number; tip: NewsTip } {
  const guess = judge(rngState, story.strength, 1, getNewsSkill(analyst))
  const strength = isFirstHand ? story.strength : guess.estimate
  const { eventId, target, isPublic } = story
  return {
    rngState: guess.rngState,
    tip: {
      ...origin,
      analystId: analyst.id,
      eventId,
      target,
      strength: Math.min(EVENT_MAX_STRENGTH, Math.max(EVENT_MIN_STRENGTH, strength)),
      heardTick: state.tick,
      isPublic,
    },
  }
}

function hearNews(
  state: GameState,
  analysts: readonly StaffMember[],
  stories: readonly Story[],
): GameState {
  let { rngState } = state.tips
  let next = state
  const tips = [...state.tips.tips]
  for (const analyst of analysts) {
    const chance = getEarlyNewsChance(state, analyst)
    for (const story of stories) {
      if (!follows(state, analyst, story.target)) continue
      if (tips.some((t) => t.storyId === story.id && t.analystId === analyst.id)) continue
      let isFirstHand = false
      if (!story.isPublic) {
        const luck = nextUniform(rngState)
        rngState = luck.rngState
        if (luck.value >= capChance(chance * getHomeEdge(state, analyst, story.target))) continue
        const moment = rollMoment(next, analyst.id, 'firstHand')
        next = moment.state
        isFirstHand = moment.happens
      }
      const heard = createTip(
        state,
        rngState,
        analyst,
        story,
        { storyId: story.id, dueTick: 0 },
        isFirstHand,
      )
      rngState = heard.rngState
      tips.push(heard.tip)
    }
  }
  return { ...next, tips: { ...next.tips, rngState, tips } }
}

/** Now and then a story goes around that is not true. */
function spreadRumour(
  state: GameState,
  analysts: readonly StaffMember[],
  stories: readonly Story[],
): GameState {
  let { rngState } = state.tips
  const draw = () => {
    const roll = nextUniform(rngState)
    rngState = roll.rngState
    return roll.value
  }
  const tips = [...state.tips.tips]
  if (draw() < RUMOURS_PER_YEAR / DAYS_PER_YEAR) {
    const kinds = onlyOn('event', EVENTS).filter((event) => event.timesPerYear > 0)
    const definition = kinds[Math.floor(draw() * kinds.length)]
    const targets = definition ? getPossibleTargets(definition, getMarket(state).stocks) : []
    const target = targets[Math.floor(draw() * targets.length)]
    const strength = EVENT_MIN_STRENGTH + draw() * (EVENT_MAX_STRENGTH - EVENT_MIN_STRENGTH)
    const dueTick = state.tick + Math.ceil(draw() * EVENT_LEAD_DAYS) * TICKS_PER_DAY
    const isTaken = [...stories, ...tips].some(
      (s) => target && s.eventId === definition?.id && isSameTarget(s.target, target),
    )
    if (definition && target && !isTaken) {
      for (const analyst of analysts.filter((a) => follows(state, a, target))) {
        const option = { choice: true, value: -1, scale: 1, temptation: RUMOUR_APPEAL }
        const decision = decide(rngState, [option], getNewsSkill(analyst))
        rngState = decision.rngState
        if (!decision.picked) continue
        const story = { eventId: definition.id, target, strength, isPublic: false }
        const heard = createTip(state, rngState, analyst, story, { storyId: null, dueTick })
        rngState = heard.rngState
        tips.push(heard.tip)
      }
    }
  }
  return { ...state, tips: { ...state.tips, rngState, tips } }
}

/** What the people of an account hear and the world does not know, one tip per story. */
function getSecrets(state: GameState, accountId: AccountId): NewsTip[] {
  // Whoever is on loan to a client still sits in the office, and hears what its analysts hear.
  const desk = isClientAccount(accountId) ? getHelpDesk(accountId) : accountId
  const skills = new Map(
    state.staff.filter((m) => m.accountId === desk).map((m) => [m.id, getNewsSkill(m)]),
  )
  const secrets = state.tips.tips
    .filter((tip) => !tip.isPublic && skills.has(tip.analystId))
    .sort((a, b) => (skills.get(b.analystId) ?? 0) - (skills.get(a.analystId) ?? 0))
  return secrets.filter(
    (tip, i) =>
      secrets.findIndex((s) => s.eventId === tip.eventId && isSameTarget(s.target, tip.target)) === i,
  )
}

/** The part of the tips that is true: the log price move that will really come. */
export function getTippedMove(
  state: GameState,
  accountId: AccountId,
): (def: StockDefinition) => number {
  const ids = new Set(getSecrets(state, accountId).map(({ storyId }) => storyId))
  return getWholeMove(state.events.upcoming.filter(({ id }) => ids.has(id)))
}

/** The part that is not true: rumours, and stories that sound bigger or smaller than they are. */
export function getImaginedMove(
  state: GameState,
  accountId: AccountId,
): (def: StockDefinition) => number {
  const believed = getWholeMove(getSecrets(state, accountId))
  const real = getTippedMove(state, accountId)
  return (def) => believed(def) - real(def)
}
