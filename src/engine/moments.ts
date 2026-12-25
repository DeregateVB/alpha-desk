import {
  CRITICAL_TRADE_GAIN,
  GOOD_DAY_CHANCE,
  GOOD_DAY_FROM_BURNOUT,
  GOOD_DAY_RELIEF,
  MAX_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { LEVEL_REWARDS, MOMENT_CHANCE, type MomentId } from '../data/experience'
import type { GameState, MomentsState, StaffMember } from '../types/game'
import { readCurve } from './decision'
import { getMomentFactor } from './experience'
import { getOfficeManager } from './housekeeping'
import { nextUniform } from './rng'
import { capChance } from './stacking'
import { getEffectiveness, isWorking } from './staffMember'

/**
 * Special moments: rare extras of people with enough experience. The level opens them,
 * and the skill makes them more likely. Each happens where its work is done:
 *
 *   criticalTrade   desk.ts, when a trade is closed
 *   firstHand       tips.ts, when an analyst hears a story early
 *   secondThought   riskOffice.ts, when a trade is about to be closed for no good reason
 *   heartToHeart    insight.ts, when an HR manager talks to somebody
 *   rightWords      backingStage.ts, when a desk leader looks at the desk
 *   firstTry        engineerStage.ts, when a systems engineer puts in a new number
 *   lastWord        dealStage.ts, when a dealmaker buys
 *   rightTone       actions/firm.ts, when a client manager bargains with a client
 *   goodDay         here, once per market day
 *
 * A new one needs an id, an entry in `LEVEL_REWARDS` and a call of `rollMoment`.
 */

export const MOMENT_IDS: readonly MomentId[] = [
  ...new Set(LEVEL_REWARDS.flatMap(({ moment }) => moment?.id ?? [])),
]

export const createMoments = (seed: number): MomentsState => ({
  // Mixed, so that moments never change the luck of the market.
  rngState: (seed ^ 0x51d7a3e9) >>> 0,
})

/** Chance of a moment at each occasion. 0 for someone without the level. */
export function getMomentChance(member: StaffMember, id: MomentId): number {
  const factor = getMomentFactor(member, id)
  if (factor === 0) return 0
  return capChance(factor * readCurve(MOMENT_CHANCE, getEffectiveness(member) * MAX_SKILL))
}

/** Whether it happens this time. Counts it for the person. `share` makes it rarer. */
export function rollMoment(
  state: GameState,
  memberId: string,
  id: MomentId,
  share = 1,
): { state: GameState; happens: boolean } {
  const member = state.staff.find((m) => m.id === memberId)
  const chance = member ? getMomentChance(member, id) * share : 0
  if (chance === 0) return { state, happens: false }
  const { value, rngState } = nextUniform(state.moments.rngState)
  const next = { ...state, moments: { ...state.moments, rngState } }
  if (value >= chance) return { state: next, happens: false }
  const staff = next.staff.map((m) =>
    m.id === memberId ? { ...m, feats: { ...m.feats, moments: (m.feats.moments ?? 0) + 1 } } : m,
  )
  return { state: { ...next, staff }, happens: true }
}

/** What a critical trade brings on top, for shares worth `amount`. */
export const getCriticalGain = (amount: number): number => amount * CRITICAL_TRADE_GAIN

/** Once per market day the office manager may cheer up whoever needs it most. */
export function haveGoodDay(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const manager = getOfficeManager(state)
  if (!manager) return state
  const [tired] = state.staff
    .filter((m) => isWorking(m) && m.burnout >= GOOD_DAY_FROM_BURNOUT)
    .sort((a, b) => b.burnout - a.burnout)
  if (!tired) return state
  const { state: next, happens } = rollMoment(state, manager.id, 'goodDay', GOOD_DAY_CHANCE)
  if (!happens) return next
  const staff = next.staff.map((m) =>
    m.id === tired.id ? { ...m, burnout: Math.max(0, m.burnout - GOOD_DAY_RELIEF) } : m,
  )
  return { ...next, staff }
}
