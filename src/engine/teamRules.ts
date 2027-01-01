import { TICKS_PER_DAY } from '../data/config'
import { STEWARD_HUNCH, STEWARD_PACE } from '../data/rulePlays'
import type { AutomationRule, GameModifiers, GameState, Team, TeamRule, TeamRules } from '../types/game'
import { canPassOn, getTeamRuleId, toTeamRule } from './automationRule'
import { decide } from './decision'
import { getRuleFit } from './ruleFit'
import { getRuleRecord, getSight, getStewardTier } from './ruleSteward'
import { getOutlooks } from './signals'
import { getWorkSkill, isWorking } from './staffMember'
import { getChief, getChiefLeanings } from './teams'

/**
 * Rules of the house in extra teams. The player and the systems engineer make the rules, and each chief decides
 * which of them fit their own people. The engine runs those in `automation.ts`, with the account of the team.
 */

const NEW: TeamRule = { on: false, why: '', lastTriggeredTick: null, runs: 0 }
const EMPTY: TeamRules = { nextTick: 0, rules: {} }

/** What speaks for a rule before it has shown anything: somebody thought about it already. As a part of `STEWARD_HUNCH`. */
const TRUST_IN_HOUSE = 0.3

function explain(on: boolean, orders: number, judged: number): string {
  if (judged > 0) return on ? 'It did my team good so far' : 'It did my team harm'
  if (orders > 0) return on ? 'It fits what we hold now' : 'It would sell what we still believe in'
  return on ? 'It costs us nothing until it is needed' : 'We do not need it'
}

function decideRule(state: GameState, team: Team, rule: AutomationRule, mods: GameModifiers, getOutlook: ReturnType<typeof getOutlooks>): GameState {
  const chief = getChief(state, team)
  if (!chief) return state
  const { automation } = state
  const before = automation.teams[team.accountId] ?? EMPTY
  const known = before.rules[rule.id] ?? NEW
  const fit = getRuleFit(state, toTeamRule(rule, team.accountId, known), mods, getSight(chief), getOutlook)
  const record = getRuleRecord(state, getTeamRuleId(rule.id, team.accountId))
  const shown = record.orders >= STEWARD_PACE[getStewardTier(chief)].orders
  const { rngState, picked } = decide(
    automation.steward.rngState,
    [{
      choice: true,
      value: STEWARD_HUNCH * TRUST_IN_HOUSE + fit.value + (shown ? record.effect : 0),
      scale: STEWARD_HUNCH + fit.scale + (shown ? Math.sqrt(record.squares) : 0),
      isKnown: true,
      // A careful chief likes anything that sells.
      leans: { bold: -0.3 },
    }],
    getWorkSkill(chief),
    getChiefLeanings(state, chief, team),
  )
  const on = picked !== null
  const next: TeamRule = { ...known, on, why: explain(on, fit.orders, shown ? record.orders : 0) }
  return {
    ...state,
    automation: { ...automation, steward: { ...automation.steward, rngState }, teams: { ...automation.teams, [team.accountId]: { ...before, rules: { ...before.rules, [rule.id]: next } } } },
  }
}

/** Each chief looks at the rules now and then, the better ones more often. */
export function runTeamRules(state: GameState, _dt: number, mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const { list } = state.teams
  const { teams, rules } = state.automation
  const isGone = (accountId: string) => !list.some((team) => team.accountId === accountId)
  if (list.length === 0 && Object.keys(teams).length === 0) return state
  let next = state
  if (Object.keys(teams).some(isGone)) {
    next = { ...state, automation: { ...state.automation, teams: Object.fromEntries(Object.entries(teams).filter(([id]) => !isGone(id))) } }
  }
  const passable = rules.filter((rule) => rule.enabled && canPassOn(rule))
  for (const team of list) {
    const chief = getChief(next, team)
    const before = next.automation.teams[team.accountId] ?? EMPTY
    if (!chief || !isWorking(chief)) continue
    // A rule that is new to them cannot wait until their next look.
    const isNew = passable.some(({ id }) => !before.rules[id])
    if (!isNew && before.nextTick > state.tick) continue
    const isDue = before.nextTick <= state.tick
    const getOutlook = getOutlooks(next, mods, undefined, team.accountId)
    for (const rule of passable) if (isDue || !before.rules[rule.id]) next = decideRule(next, team, rule, mods, getOutlook)
    const now = next.automation.teams[team.accountId] ?? EMPTY
    const kept = Object.fromEntries(Object.entries(now.rules).filter(([id]) => rules.some((rule) => rule.id === id)))
    const nextTick = isDue ? state.tick + STEWARD_PACE[getStewardTier(chief)].every * TICKS_PER_DAY : before.nextTick
    next = { ...next, automation: { ...next.automation, teams: { ...next.automation.teams, [team.accountId]: { nextTick, rules: kept } } } }
  }
  return next
}

/** What a chief made of the rules, for the page of the team. */
export interface TeamRuleView {
  id: string
  on: boolean
  why: string
  runs: number
}

export const getTeamRuleViews = ({ automation }: Pick<GameState, 'automation'>, accountId: string): (TeamRuleView & { rule: AutomationRule })[] =>
  automation.rules.flatMap((rule) => {
    const known = automation.teams[accountId]?.rules[rule.id]
    return known && rule.enabled && canPassOn(rule) ? [{ id: rule.id, rule, on: known.on, why: known.why, runs: known.runs }] : []
  })
