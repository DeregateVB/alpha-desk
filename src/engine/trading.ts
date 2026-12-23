import { BASE_FEE_RATE, BASE_SLIPPAGE_RATE, SCARCITY } from '../data/config'
import type { GameModifiers } from '../types/game'

/**
 * Trade pricing, shared by the actions and by the UI's selectors. `float` is the number
 * of shares that can be traded, from `supply.ts`. An order that takes a large part of
 * them moves the price while it is filled.
 */

export interface Quote {
  /** Average price per share after slippage. */
  fillPrice: number
  fee: number
  /** Cash paid for a buy, or received for a sell. */
  total: number
}

const feeRate = (mods: GameModifiers) => BASE_FEE_RATE * mods.feeMult
const slippageRate = (mods: GameModifiers) => BASE_SLIPPAGE_RATE * mods.slippageMult

/** What the price is multiplied with once the shares are bought, or sold if negative. */
export const getOrderImpact = (shares: number, float: number): number =>
  Math.exp((SCARCITY * shares) / float)

/** The same on average while the order is filled. */
export function getAverageImpact(shares: number, float: number): number {
  const move = (SCARCITY * shares) / float
  return move === 0 ? 1 : Math.expm1(move) / move
}

export function quoteBuy(
  price: number,
  shares: number,
  mods: GameModifiers,
  float = Infinity,
): Quote {
  const fillPrice = price * getAverageImpact(shares, float) * (1 + slippageRate(mods))
  const fee = fillPrice * shares * feeRate(mods)
  return { fillPrice, fee, total: fillPrice * shares + fee }
}

export function quoteSell(
  price: number,
  shares: number,
  mods: GameModifiers,
  float = Infinity,
): Quote {
  const fillPrice = price * getAverageImpact(-shares, float) * Math.max(0, 1 - slippageRate(mods))
  const fee = fillPrice * shares * feeRate(mods)
  return { fillPrice, fee, total: fillPrice * shares - fee }
}

/** How many shares `money` buys, costs included. Not rounded. */
export function getSharesFor(
  price: number,
  money: number,
  mods: GameModifiers,
  float = Infinity,
): number {
  const shares = money / quoteBuy(price, 1, mods).total
  return Number.isFinite(float) ? (float / SCARCITY) * Math.log1p((shares * SCARCITY) / float) : shares
}

/** Most whole shares that `cash` covers, costs included. */
export function maxAffordableShares(
  price: number,
  cash: number,
  mods: GameModifiers,
  float = Infinity,
): number {
  const shares = Math.floor(getSharesFor(price, cash, mods, float))
  if (!Number.isFinite(shares) || shares <= 0) return 0
  // Division can round up at an exact boundary.
  return quoteBuy(price, shares, mods, float).total <= cash ? shares : shares - 1
}

export interface TradingCosts {
  fee: number
  slippage: number
}

/** Cost of buying `notional` at the market price and selling it again. */
export function getRoundTripCosts(notional: number, mods: GameModifiers): TradingCosts {
  const buy = quoteBuy(1, notional, mods)
  const sell = quoteSell(1, notional, mods)
  const fee = buy.fee + sell.fee
  return { fee, slippage: buy.total - sell.total - fee }
}
