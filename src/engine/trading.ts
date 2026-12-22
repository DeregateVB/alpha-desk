import { BASE_FEE_RATE, BASE_SLIPPAGE_RATE } from '../data/config'
import type { GameModifiers } from '../types/game'

/** Trade pricing, shared by the actions and by the UI's selectors. */

export interface Quote {
  /** Price per share after slippage. */
  fillPrice: number
  fee: number
  /** Cash paid for a buy, or received for a sell. */
  total: number
}

const feeRate = (mods: GameModifiers) => BASE_FEE_RATE * mods.feeMult
const slippageRate = (mods: GameModifiers) => BASE_SLIPPAGE_RATE * mods.slippageMult

export function quoteBuy(price: number, shares: number, mods: GameModifiers): Quote {
  const fillPrice = price * (1 + slippageRate(mods))
  const fee = fillPrice * shares * feeRate(mods)
  return { fillPrice, fee, total: fillPrice * shares + fee }
}

export function quoteSell(price: number, shares: number, mods: GameModifiers): Quote {
  const fillPrice = price * Math.max(0, 1 - slippageRate(mods))
  const fee = fillPrice * shares * feeRate(mods)
  return { fillPrice, fee, total: fillPrice * shares - fee }
}

/** Most whole shares that `cash` covers, costs included. */
export function maxAffordableShares(price: number, cash: number, mods: GameModifiers): number {
  const shares = Math.floor(cash / quoteBuy(price, 1, mods).total)
  if (!Number.isFinite(shares) || shares <= 0) return 0
  // Division can round up at an exact boundary.
  return quoteBuy(price, shares, mods).total <= cash ? shares : shares - 1
}
