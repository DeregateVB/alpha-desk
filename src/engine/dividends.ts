import { ASSETS } from '../data/assets'
import { SECONDS_PER_YEAR } from '../data/config'
import type { AssetDefinition, GameModifiers, GameState } from '../types/game'
import { collectDividendCash } from './automation'

/** Annual yield after bonuses and, for funds, after the expense ratio. */
export function getNetYield(def: AssetDefinition, mods: GameModifiers): number {
  const gross = def.dividendYieldAnnual * mods.dividendYieldMult
  return Math.max(0, gross - def.expenseRatioAnnual * mods.feeMult)
}

/**
 * Dividends build up every tick and are paid out on the asset's interval, so
 * holding for part of a period earns that part, and buying just before a payout
 * earns almost nothing.
 */
export function processDividends(state: GameState, dt: number, mods: GameModifiers): GameState {
  const assets = { ...state.assets }
  const holdings = { ...state.holdings }
  let cash = state.cash
  let paid = 0
  let paidInCash = 0

  for (const def of ASSETS) {
    const asset = assets[def.id]
    if (!asset) continue
    const holding = holdings[def.id]
    const earned = holding
      ? (holding.shares * asset.price * getNetYield(def, mods) * dt) / SECONDS_PER_YEAR
      : 0
    const accrued = asset.accruedDividend + earned
    const isPayout = state.tick % def.payoutIntervalTicks === 0

    if (!isPayout || accrued <= 0) {
      if (earned > 0) assets[def.id] = { ...asset, accruedDividend: accrued }
      continue
    }

    paid += accrued
    assets[def.id] = { ...asset, accruedDividend: 0 }
    // DRIP reinvests at the market price, with no fee or slippage. A position
    // that has been sold pays cash instead of being reopened.
    if (asset.dripEnabled && holding) {
      holdings[def.id] = {
        shares: holding.shares + accrued / asset.price,
        costBasis: holding.costBasis + accrued,
      }
    } else {
      cash += accrued
      paidInCash += accrued
    }
  }

  const next = {
    ...state,
    assets,
    holdings,
    cash,
    stats: { ...state.stats, totalDividends: state.stats.totalDividends + paid },
  }
  return paidInCash > 0 ? collectDividendCash(next, paidInCash) : next
}
