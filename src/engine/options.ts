import {
  DAYS_PER_YEAR,
  DESK_HORIZON_DAYS,
  HISTORY_INTERVAL_TICKS,
  OPTION_MARGIN,
  OPTION_MOST_PAID,
  OPTION_SELLER_SIGHT,
  OPTION_SWING,
  TICKS_PER_DAY,
} from '../data/config'
import type { AccountId, AssetId, AssetState, GameState, OptionContract, OptionKind, OptionsState } from '../types/game'

/**
 * What calls and puts are worth, and who has which. The seller stands outside the firm, like the
 * people who sell shares. The firm pays the whole premium at once, so it never owes anything, and
 * the seller puts the most that a contract can pay aside, so it always pays.
 */

export const createOptions = (): OptionsState => ({ contracts: [], nextId: 1, seller: { premiums: 0, payouts: 0 } })

type WithOptions = Pick<GameState, 'options'>

/** Null in `options` means that no seller deals with this firm, such as a rival. */
export const getContracts = ({ options }: WithOptions): readonly OptionContract[] => options?.contracts ?? []

export const getContractsOf = (state: WithOptions, trader: { id: string; accountId: AccountId }): OptionContract[] =>
  getContracts(state).filter(({ traderId, accountId }) => traderId === trader.id && accountId === trader.accountId)

// The formula -------------------------------------------------------------------------------

/** Chance that a usual random number is below `x`. */
function getNormalShare(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x))
  const tail = 0.3989422804 * Math.exp((-x * x) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x > 0 ? 1 - tail : tail
}

/** What it pays on average without a limit, if the price is `mean` on average and off by `spread`, as a log. */
function getOpenPayout(kind: OptionKind, mean: number, strike: number, spread: number): number {
  const sign = kind === 'call' ? 1 : -1
  if (spread < 1e-6) return Math.max(0, sign * (mean - strike))
  const d = Math.log(mean / strike) / spread + spread / 2
  return sign * (mean * getNormalShare(sign * d) - strike * getNormalShare(sign * (d - spread)))
}

/** Beyond this price it pays no more. */
const getEnd = (kind: OptionKind, strike: number): number => strike * (1 + (kind === 'call' ? OPTION_MOST_PAID : -OPTION_MOST_PAID))

/** What one unit pays on average. */
export const getExpectedPayout = (kind: OptionKind, mean: number, strike: number, spread: number): number =>
  mean <= 0
    ? getUnitPayout(kind, 0, strike)
    : Math.max(0, getOpenPayout(kind, mean, strike, spread) - getOpenPayout(kind, mean, getEnd(kind, strike), spread))

/** What one unit pays at this price. */
export const getUnitPayout = (kind: OptionKind, price: number, strike: number): number =>
  Math.min(strike * OPTION_MOST_PAID, Math.max(0, kind === 'call' ? price - strike : strike - price))

/**
 * How much a price moves in a year, from what it really did lately. Prices here move more over
 * minutes than their small steps say, because news and reports come on top.
 */
export function getSwing({ history }: Pick<AssetState, 'history'>): number {
  const { least, weight, most, unknown, points } = OPTION_SWING
  if (history.length < points) return unknown
  const steps = history.slice(1).map((price, i) => Math.log(price / (history[i] ?? price)))
  const mean = steps.reduce((sum, step) => sum + step, 0) / steps.length
  const square = steps.reduce((sum, step) => sum + (step - mean) ** 2, 0) / (steps.length - 1)
  const measured = Math.sqrt((square * DAYS_PER_YEAR * TICKS_PER_DAY) / HISTORY_INTERVAL_TICKS)
  return Math.min(most, Math.hypot(least, weight * measured))
}

export const getSpread = (swing: number, days: number): number => swing * Math.sqrt(Math.max(0, days) / DAYS_PER_YEAR)

/** How far the seller expects a price to go, from all that really moves it. */
export const getSellerView = (expected: number): number => OPTION_SELLER_SIGHT * Math.max(-1, expected)

/** What is still to come of the move that the seller expected. What the price has done already is over. */
function getMoveLeft(price: number, strike: number, growth: number, days: number): number {
  if (!(price > 0)) return 0
  const toGo = (strike * (1 + growth)) / price - 1
  const most = (growth * days) / DESK_HORIZON_DAYS
  return growth > 0 ? Math.min(most, Math.max(0, toGo)) : Math.max(most, Math.min(0, toGo))
}

/** What the seller thinks one unit is worth. */
export const getFairPrice = (kind: OptionKind, price: number, strike: number, swing: number, days: number, growth: number): number =>
  getExpectedPayout(kind, price * (1 + getMoveLeft(price, strike, growth, days)), strike, getSpread(swing, days))

export const getAskPrice = (...about: Parameters<typeof getFairPrice>): number => getFairPrice(...about) * (1 + OPTION_MARGIN)

export const getDaysLeft = ({ tick }: Pick<GameState, 'tick'>, { endsTick }: OptionContract): number => Math.max(0, endsTick - tick) / TICKS_PER_DAY

/** What the seller would pay for it now. At the end it is the payout. */
export function getContractWorth(state: Pick<GameState, 'assets' | 'tick'>, contract: OptionContract): number {
  const { kind, assetId, strike, swing, growth, units } = contract
  const price = state.assets[assetId]?.price ?? 0
  const days = getDaysLeft(state, contract)
  return units * (days > 0 ? getFairPrice(kind, price, strike, swing, days, growth) * (1 - OPTION_MARGIN) : getUnitPayout(kind, price, strike))
}

/** What the seller has put aside for it: the most that it can pay. */
export const getCollateral = ({ strike, units }: Pick<OptionContract, 'strike' | 'units'>): number => strike * OPTION_MOST_PAID * units

// Sums --------------------------------------------------------------------------------------

type Counting = Pick<GameState, 'assets' | 'tick' | 'options'>

export const getOptionsWorth = (state: Counting, accountId: AccountId): number =>
  getContracts(state).reduce((sum, contract) => (contract.accountId === accountId ? sum + getContractWorth(state, contract) : sum), 0)

export const getOptionsWorthOf = (state: Counting, trader: { id: string; accountId: AccountId }): number =>
  getContractsOf(state, trader).reduce((sum, contract) => sum + getContractWorth(state, contract), 0)

export interface OptionsUse {
  premiums: number
  collateral: number
  ofTrader: number
  ofAsset: (assetId: AssetId) => number
}

/** How much of the limits is in use, by what was paid and not by what it is worth now, so that a loss makes no room for more. */
export function getOptionsUse(state: WithOptions, trader: { id: string; accountId: AccountId }): OptionsUse {
  const all = getContracts(state).filter(({ accountId }) => accountId === trader.accountId)
  const add = (list: readonly OptionContract[]) => list.reduce((sum, { premium }) => sum + premium, 0)
  return {
    premiums: add(all),
    collateral: all.reduce((sum, contract) => sum + getCollateral(contract), 0),
    ofTrader: add(all.filter(({ traderId }) => traderId === trader.id)),
    ofAsset: (id) => add(all.filter(({ assetId }) => assetId === id)),
  }
}

/** What was traded, in words: "a call on NVDA", or only the ticker of a share. */
export const nameTraded = (ticker: string, option?: OptionKind | null): string => (option ? `a ${option} on ${ticker}` : ticker)
