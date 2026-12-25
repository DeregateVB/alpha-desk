import type { AssetId } from './market'

/** Money: accounts, what is saved for, and debts. */

export interface Holding {
  /** Can be fractional, because dividends buy fractions. */
  shares: number
  /** Total cash paid for the shares still held, fees included. */
  costBasis: number
}

/** Lifetime totals of one account. */
export interface AccountStats {
  totalDividends: number
  totalFees: number
  realizedPnl: number
}

export type AccountId = string

/**
 * A separate pot of money: the trading firm, the hedge fund or the factory
 * company. Each has its own cash, shares, dividends and debts. The only money that
 * goes from one to another is what a hedge fund owes the firm in fees.
 */
/** Cash that traders and rules may not invest. See `reserve.ts`. */
export interface CashReserve {
  /** `percent` is of cash and the open trades of traders, as a whole percent. */
  unit: 'percent' | 'money'
  size: number
}

/** What a goal is about, such as a site and a number of lines. Its kind says what each one means. */
export type GoalArg = string | number

/** Something that the player saves for. */
export interface SavingsGoal {
  id: number
  /** One of `GOAL_KINDS`. */
  kind: string
  args: readonly GoalArg[]
  /** Bought as soon as the money for it is there. */
  isAutomatic: boolean
}

export interface SavingsPlan {
  /** The first one gets its money first. */
  goals: SavingsGoal[]
}

export interface AccountState {
  id: AccountId
  name: string
  cash: number
  reserve: CashReserve
  holdings: Record<AssetId, Holding>
  /** Dividends earned per asset since its last payout. */
  accruedDividends: Record<AssetId, number>
  /** Dividends buy more of the same shares instead of being paid as cash. */
  reinvestsDividends: boolean
  /** Dividends paid out as cash that no sweep rule has invested yet. */
  sweepableDividends: number
  upkeep: UpkeepState
  stats: AccountStats
}

/** The trading firm always exists. */
export interface Accounts {
  firm: AccountState
  [id: AccountId]: AccountState
}

export interface RescueState {
  owed: number
}

export interface UpkeepState {
  /** Costs that neither dividends nor cash could cover. Settled first. */
  unpaid: number
  /** Lifetime totals. */
  paidFromDividends: number
  paidFromCash: number
}
