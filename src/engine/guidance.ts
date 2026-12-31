import { GUIDANCE_DAYS, GUIDANCE_STRESS, GUIDANCE_SWINGS, TICKS_PER_DAY } from '../data/config'
import type { GameState } from '../types/game'
import type { ForceSource } from './forces'
import { isFeatureOn } from './switches'

/** What a lowered outlook does to a stock and to the people who hold it. The outlook itself is in `investors.ts`. */

/** Whether a company has just said that it expects less. */
const isShaken = (state: GameState, id: string): boolean => {
  const report = state.reports[id]
  return report?.catalystKind === 'guidanceCut' && state.tick - report.tick < GUIDANCE_DAYS * TICKS_PER_DAY
}

/** Nobody agrees on a price then. Where the price goes follows from the report itself. */
export const guidanceForces: ForceSource = (state) => {
  if (!isFeatureOn('catalysts')) return () => []
  const forces = [{ volatilityMult: GUIDANCE_SWINGS }]
  return ({ id }) => (isShaken(state, id) ? forces : [])
}

/** How much more tiring the day is for a trader who holds such stocks. 1 = as always. */
export function getGuidanceStress(state: GameState, traderId: string): number {
  if (!isFeatureOn('catalysts')) return 1
  const shaken = state.desk.positions.reduce((count, position) => count + (position.traderId === traderId && isShaken(state, position.assetId) ? 1 : 0), 0)
  return 1 + Math.min(GUIDANCE_STRESS.most, GUIDANCE_STRESS.each * shaken)
}
