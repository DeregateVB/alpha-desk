import type { AccountId, AccountState, CashReserve, GameState } from '../types/game'
import { getAccount } from './accounts'
import { getSavingsTotal } from './savings'

/**
 * Cash that nothing invests by itself: a cushion, and what is on the savings list. Whatever buys on its own, such as traders and
 * rules, asks `getInvestable` instead of looking at the cash. Costs and the player's
 * own purchases may use the reserve, because that is what it is for. Nothing is ever
 * sold to fill it.
 */

export interface Investable {
  /** What the player always wants to keep. */
  cushion: number
  /** The same with everything on the savings list. */
  target: number
  /** What is there of it now. */
  kept: number
  /** Cash that may be invested now. */
  cash: number
  /** The cushion in percent, as `CashReserve` counts it. */
  targetPercent: number
}

/** Why a reserve cannot be used, or null. Shared by actions and saves. */
export function getReserveError({ unit, size }: CashReserve): string | null {
  if (!Number.isFinite(size) || size < 0) return 'Pick a reserve of zero or more.'
  if (unit === 'percent' && size > 100) return 'Pick between 0% and 100%.'
  return null
}

const getInvestedByTraders = (state: GameState, accountId: AccountId): number =>
  state.desk.positions.reduce(
    (sum, position) =>
      position.accountId === accountId
        ? sum + position.shares * (state.assets[position.assetId]?.price ?? 0)
        : sum,
    0,
  )

export function getInvestable(state: GameState, account: AccountState): Investable {
  const { unit, size } = account.reserve
  const cash = Math.max(0, account.cash)
  const total = cash + getInvestedByTraders(state, account.id)
  const cushion = unit === 'percent' ? (total * size) / 100 : size
  const target = cushion + getSavingsTotal(state, account.id)
  return {
    cushion,
    target,
    kept: Math.min(cash, target),
    cash: Math.max(0, cash - target),
    targetPercent: total > 0 ? Math.min(100, (cushion / total) * 100) : 0,
  }
}

/** Cash that staff may use, also for buildings and people. An account that is gone has none. */
export function getSpendable(state: GameState, accountId: AccountId): number {
  const account = getAccount(state, accountId)
  return account ? getInvestable(state, account).cash : 0
}
