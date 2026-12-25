import {
  DESK_HURDLE,
  IMPRESSION_DAYS,
  MAX_SKILL,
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
import { getPersonModifiers } from './person'
import { hashText } from './rng'
import { SIGNALS, type Outlook } from './signals'
import { getOutput } from './staffMember'
import { think, type Clue, type Opinion, type Trap } from './thinking'

/**
 * What a trader thinks of an asset. This file turns the signals of the market into clues
 * for `thinking.ts`, and an opinion into the size of a trade. It decides nothing.
 */

const toSkill = (value: number): number => Math.min(MAX_SKILL, Math.max(MIN_SKILL, value))

/** Their skill for one kind of clue: what they are at work, and better or worse where they are. */
export function getClueSkill(trader: StaffMember, usual: number, id: StaffSkill | undefined): number {
  if (!id) return usual
  const weights = Object.entries(ROLES[trader.role].scopeWeights[trader.assignment.scope]) as [StaffSkill, number][]
  const average = weights.reduce((sum, [skill, weight]) => sum + weight * (trader.skills[skill] ?? MIN_SKILL), 0)
  return toSkill(usual + ((trader.skills[id] ?? MIN_SKILL) - average) * getOutput(trader))
}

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
  const clues = SIGNALS.flatMap(({ id, skill: kind, hardness = 1 }): Clue[] => {
    const value = outlook.told[id] ?? outlook.parts[id]
    if (value === undefined) return []
    return [{ id, value, glance: outlook.glances[id] ?? value, skill: getTaughtSkill(state, trader.id, id, getClueSkill(trader, skill, kind)), hardness: hardness * (outlook.eased[id] ?? 1) }]
  })
  const fallsFor = readCurve(TEMPTATION, skill) * getPersonModifiers(trader).temptationMult
  return think(
    getOpinionKey(state, trader, def, isStudied),
    {
      skill,
      selfKnowledge: getSelfKnowledge(trader),
      scale: OPINION_ERROR,
      usual: DESK_HURDLE,
      isStudied,
    },
    clues,
    traps.map(({ id, value }) => ({ id, value: value * fallsFor * getTrapLeft(state, trader.id, id) })),
  )
}

/** Whoever controls risk well knows how much they do not know. */
export const getSelfKnowledge = (trader: StaffMember): number =>
  toSkill((trader.skills.riskControl ?? MIN_SKILL) * getOutput(trader))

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
