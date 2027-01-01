import { SECONDS_PER_YEAR } from '../data/config'
import type { AccountState, GameModifiers, GameState } from '../types/game'
import { getNetYield } from './dividends'
import { getMarket } from './listings'
import { getUpkeepBreakdown } from './upkeep'

/** What the shares of an account pay, after the costs of funds. */
export function getDividendsPerMinute(state: GameState, { holdings }: AccountState, mods: GameModifiers): number {
  const { byId } = getMarket(state)
  return Object.entries(holdings).reduce((sum, [id, { shares }]) => {
    const def = byId.get(id)
    return def ? sum + (shares * (state.assets[id]?.price ?? 0) * getNetYield(def, mods) * 60) / SECONDS_PER_YEAR : sum
  }, 0)
}

/** The part of the running costs of the firm that dividends pay. 1 is all of them, and also without any costs. */
export function getCoverage(state: GameState, mods: GameModifiers): number {
  const upkeep = getUpkeepBreakdown(state).total
  return upkeep > 0 ? getDividendsPerMinute(state, state.accounts.firm, mods) / upkeep : 1
}
