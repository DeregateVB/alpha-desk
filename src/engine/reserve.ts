import type { AccountId, AccountState, CashReserve, GameState } from '../types/game'

/**
 * Cash that nothing invests by itself. Whatever buys on its own, such as traders and
 * rules, asks `getInvestable` instead of looking at the cash. Costs and the player's
 * own purchases may use the reserve, because that is what it is for. Nothing is ever
 * sold to fill it.
 */

export interface Investable {
  /** What the player wants to keep. */
  target: number
  /** What is there of it now. */
  kept: number
  /** Cash that may be invested now. */
  cash: number
  /** The same reserve in percent, as `CashReserve` counts it. */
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
  const target = unit === 'percent' ? (total * size) / 100 : size
  return {
    target,
    kept: Math.min(cash, target),
    cash: Math.max(0, cash - target),
    targetPercent: total > 0 ? Math.min(100, (target / total) * 100) : 0,
  }
}
