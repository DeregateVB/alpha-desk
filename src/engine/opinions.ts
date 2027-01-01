import { getSkillCeiling } from './mastery'
import {
  DESK_HURDLE,
  IMPRESSION_DAYS,
  MIN_SKILL,
  OPINION_DAYS,
  OPINION_ERROR,
  SIZE_EDGE,
  SIZE_RANGE,
  TICKS_PER_DAY,
} from '../data/config'
import { ROLES } from '../data/roles'
import { TEMPTATION } from '../data/skillCurves'
import type { AssetDefinition, GameState, StaffMember, StaffSkill } from '../types/game'
import { readCurve } from './curve'
import { getTaughtSkill, getTrapLeft } from './mistakes'
import { getPersonModifiers, getSees } from './person'
import { rememberWhile } from './remember'
import { hashText } from './rng'
import { SIGNALS, type Outlook } from './signals'
import { getOutput } from './staffMember'
import { getSwitches } from './switches'
import { addTraps, thinkClues, type Clue, type Opinion, type Thought, type Trap } from './thinking'

/**
 * What a trader thinks of an asset. This file turns the signals of the market into clues
 * for `thinking.ts`, and an opinion into the size of a trade. It decides nothing.
 */

const toSkill = (trader: StaffMember, value: number): number => Math.min(getSkillCeiling(trader), Math.max(MIN_SKILL, value))

/** Their skill for one kind of clue: what they are at work, and better or worse where they are. */
export function getClueSkill(trader: StaffMember, usual: number, id: StaffSkill | undefined): number {
  if (!id) return usual
  return toSkill(trader, usual + ((trader.skills[id] ?? MIN_SKILL) - getAverageSkill(trader)) * getOutput(trader))
}

/** Every clue about every asset asks for it. */
const getAverageSkill = rememberWhile((trader: StaffMember): number => {
  const weights = Object.entries(ROLES[trader.role].scopeWeights[trader.assignment.scope]) as [StaffSkill, number][]
  return weights.reduce((sum, [skill, weight]) => sum + weight * (trader.skills[skill] ?? MIN_SKILL), 0)
})

/** Stays the same for some time, and then changes on a day of its own for each asset. */
function getOpinionKey({ tick }: GameState, trader: StaffMember, def: AssetDefinition, isStudied: boolean): string {
  const lasts = isStudied ? OPINION_DAYS : IMPRESSION_DAYS
  const matter = `opinion:${trader.id}:${def.id}:${isStudied}`
  return `${matter}:${Math.floor((Math.floor(tick / TICKS_PER_DAY) + (hashText(matter) % lasts)) / lasts)}`
}

export function getOpinion(
  state: GameState,
  trader: StaffMember,
  def: AssetDefinition,
  outlook: Outlook,
  /** What each trap seems to add to the return for someone who falls for all of it. */
  traps: readonly Trap[],
  /** With or without help. */
  skill: number,
  isStudied: boolean,
): Opinion {
  const fallsFor = readCurve(TEMPTATION, skill) * getPersonModifiers(trader).temptationMult
  return addTraps(
    getThought(state, trader, def, outlook, skill, isStudied),
    traps.map(({ id, value }) => ({ id, value: value * fallsFor * getTrapLeft(state, trader.id, id) })),
  )
}

/** Everything that a thought follows from, next to the outlook. */
interface ThoughtKey {
  tick: number
  switches: ReturnType<typeof getSwitches>
  mistakes: GameState['mistakes'][string] | undefined
  skills: StaffMember['skills']
  assignment: StaffMember['assignment']
  output: number
  sees: ReturnType<typeof getSees>
  care: number
  skill: number
  isStudied: boolean
}

/** What each trader made of an outlook. */
const thoughts = new WeakMap<Outlook, Map<string, { key: ThoughtKey; thought: Thought }[]>>()

const isSameKey = (a: ThoughtKey, b: ThoughtKey): boolean =>
  a.skill === b.skill && a.isStudied === b.isStudied && a.output === b.output && a.sees === b.sees && a.care === b.care && a.skills === b.skills &&
  a.assignment === b.assignment && a.tick === b.tick && a.mistakes === b.mistakes && a.switches === b.switches

/**
 * The same person thinks about the same asset several times a day: when they search, when they
 * decide, and once more for each perk that may have changed the decision (`proof.ts`). Most
 * perks only change what fools them, so the thought itself is kept.
 */
function getThought(
  state: GameState,
  trader: StaffMember,
  def: AssetDefinition,
  outlook: Outlook,
  skill: number,
  isStudied: boolean,
): Thought {
  let byTrader = thoughts.get(outlook)
  if (!byTrader) thoughts.set(outlook, (byTrader = new Map()))
  let mine = byTrader.get(trader.id)
  if (!mine) byTrader.set(trader.id, (mine = []))
  const { skills, assignment } = trader
  const sees = getSees(trader)
  const care = getPersonModifiers(trader).studyMult
  const key: ThoughtKey = {
    tick: state.tick, switches: getSwitches(), mistakes: state.mistakes[trader.id], skills, assignment, output: getOutput(trader), sees, care, skill, isStudied,
  }
  const before = mine.find((entry) => isSameKey(entry.key, key))
  if (before) return before.thought
  const clues = SIGNALS.flatMap(({ id, skill: kind, hardness = 1 }): Clue[] => {
    const value = outlook.told[id] ?? outlook.parts[id]
    if (value === undefined) return []
    return [{ id, value, glance: outlook.glances[id] ?? value, skill: toSkill(trader, getTaughtSkill(state, trader.id, id, getClueSkill(trader, skill, kind)) + (sees[id] ?? 0)), hardness: hardness * (outlook.eased[id] ?? 1) }]
  })
  const thought = thinkClues(
    getOpinionKey(state, trader, def, isStudied),
    { skill, selfKnowledge: getSelfKnowledge(trader), scale: OPINION_ERROR, usual: DESK_HURDLE, isStudied, care },
    clues,
  )
  mine.push({ key, thought })
  return thought
}

/** Whoever controls risk well knows how much they do not know. */
export const getSelfKnowledge = (trader: StaffMember): number =>
  toSkill(trader, (trader.skills.riskControl ?? MIN_SKILL) * getOutput(trader))

/** How large a trade is next to a usual one: large if they are sure of a lot, small if they doubt it. */
export function getSize({ believed, sure }: Opinion): number {
  const [smallest, largest] = SIZE_RANGE
  return Math.min(largest, smallest + (1 - smallest) * sure * Math.max(0, (believed - DESK_HURDLE) / SIZE_EDGE))
}

/** The clue that speaks most for (`sign` 1) or against it in their eyes, or null. */
export function getMainClue({ read }: Opinion, sign: number): string | null {
  const [best] = Object.entries(read)
    .filter(([, move]) => move * sign > 0)
    .sort(([, a], [, b]) => (b - a) * sign)
  return best?.[0] ?? null
}
