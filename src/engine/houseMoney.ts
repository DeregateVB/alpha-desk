import { HOUSE_LEAST_MONEY } from '../data/config'
import type { AccountId, AccountState, GameState } from '../types/game'
import { getDeskCapacity } from './desk'
import { getFreeHolding } from './positions'

/**
 * How much rules may invest without a trader. Shares that nobody looks after need no people, so
 * without a limit they would grow by themselves for ever, and people would not matter.
 */

/** As much as the traders of the account handle themselves, and a little without any. */
export const getHouseLimit = (state: GameState, accountId: AccountId): number =>
  Math.max(HOUSE_LEAST_MONEY, getDeskCapacity(state, accountId))

/** What rules may still buy, in dollars. */
export function getHouseRoom(state: GameState, account: AccountState): number {
  const invested = Object.keys(account.holdings).reduce((sum, assetId) => {
    const shares = getFreeHolding(state, account, assetId)?.shares ?? 0
    return sum + shares * (state.assets[assetId]?.price ?? 0)
  }, 0)
  return Math.max(0, getHouseLimit(state, account.id) - invested)
}
