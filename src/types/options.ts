import type { AccountId } from './account'
import type { TradeThought } from './desk'
import type { AssetId } from './market'

/** Calls and puts: bets on where a price is going, bought from a seller outside the firm. See `docs/options.md`. */

/** A call pays when the price has risen, a put when it has fallen. */
export type OptionKind = 'call' | 'put'

export interface OptionContract {
  id: number
  kind: OptionKind
  traderId: string
  accountId: AccountId
  assetId: AssetId
  /** The price from which on it pays. */
  strike: number
  /** Shares that it is about. Nobody owns them. */
  units: number
  /** Paid to the seller. It has left the account, so it is the deposit and the most that can be lost. */
  premium: number
  /** What a clumsy order cost on top. */
  costs: number
  /** How much the price moved per year when it was priced. */
  swing: number
  /** How far the seller expected the price to go until the end, 0.05 = a rise of 5%. */
  growth: number
  openedTick: number
  endsTick: number
  /** Whose research helped to pick it, and their share of the result. */
  research: { analystId: string; share: number } | null
  thought?: TradeThought
  /** What the borrowed shares of a put have cost so far, taken from the account. */
  borrowPaid?: number
  /** What the account could not pay of that. It comes off the payout. */
  borrowOwed?: number
}

export interface OptionsState {
  contracts: OptionContract[]
  nextId: number
  /** What the seller got from the firm and paid to it so far. */
  seller: { premiums: number; payouts: number; borrow?: number }
}
