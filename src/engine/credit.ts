import { MOST_OF_FLOAT } from '../data/config'
import { BORROW_BPS, CREDIT_CYCLE, CREDIT_REGIMES, type CreditRegimeId } from '../data/mastery'
import type { AssetDefinition, GameState, StaffMember } from '../types/game'
import { getCrowdedShare } from './supply'
import { isFeatureOn } from './switches'
import { getIncomeLean } from './tastes'

/**
 * How dear money is, and what it costs to borrow a stock. Both follow from the market cycle and
 * from what firms hold, so nothing is saved. They colour what traders think and never a price.
 */

export function getCreditRegime({ macro, tick }: Pick<GameState, 'macro' | 'tick'>): CreditRegimeId {
  if (!isFeatureOn('creditRegime')) return 'neutral'
  const done = (tick - macro.startedTick) / Math.max(1, macro.shiftTick - macro.startedTick)
  return CREDIT_CYCLE[macro.regimeId]?.find(({ until }) => done <= until)?.regime ?? 'neutral'
}

/** Above 0 speaks against buying. Only the two types that live on income or on swings care. */
export function getCreditDoubt(state: GameState, trader: StaffMember, def: AssetDefinition): number {
  if (trader.archetypeId === 'dividend-trader') return CREDIT_REGIMES[getCreditRegime(state)].dividendDoubt * getIncomeLean(def)
  if (trader.archetypeId === 'options-trader') return CREDIT_REGIMES[getCreditRegime(state)].optionsDoubt
  return 0
}

/** 0: nobody holds it. 1: firms hold as much of it as they ever can. */
export const getCrowdingIndex = (state: GameState, def: AssetDefinition): number =>
  Math.min(1, getCrowdedShare(state, def) / MOST_OF_FLOAT)

/** What borrowing the stock would cost a year, in hundredths of a percent. */
export const getBorrowBps = (state: GameState, def: AssetDefinition): number =>
  Math.round(BORROW_BPS.base + BORROW_BPS.crowded * getCrowdingIndex(state, def) ** 2 + CREDIT_REGIMES[getCreditRegime(state)].borrowBps)
