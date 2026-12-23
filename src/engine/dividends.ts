import { SECONDS_PER_YEAR } from '../data/config'
import type { AccountState, AssetDefinition, GameModifiers, GameState } from '../types/game'
import { hasDrip } from './accounts'
import { isSweeping } from './automationRule'
import { getMarket } from './listings'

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
  const accounts = { ...state.accounts }
  for (const account of Object.values(state.accounts)) {
    accounts[account.id] = stepDividends(state, account, dt, mods)
  }
  return { ...state, accounts }
}

function stepDividends(
  state: GameState,
  account: AccountState,
  dt: number,
  mods: GameModifiers,
): AccountState {
  const accruedDividends = { ...account.accruedDividends }
  const holdings = { ...account.holdings }
  let paid = 0
  let paidInCash = 0

  for (const def of getMarket(state).assets) {
    const asset = state.assets[def.id]
    if (!asset) continue
    const holding = holdings[def.id]
    const earned = holding
      ? (holding.shares * asset.price * getNetYield(def, mods) * dt) / SECONDS_PER_YEAR
      : 0
    const accrued = (accruedDividends[def.id] ?? 0) + earned
    if (accrued <= 0) continue
    if (state.tick % def.payoutIntervalTicks !== 0) {
      accruedDividends[def.id] = accrued
      continue
    }

    paid += accrued
    delete accruedDividends[def.id]
    // DRIP reinvests at the market price, with no fee or slippage. A position
    // that has been sold pays cash instead of being reopened.
    if (holding && hasDrip(account, def)) {
      holdings[def.id] = {
        shares: holding.shares + accrued / asset.price,
        costBasis: holding.costBasis + accrued,
      }
    } else {
      paidInCash += accrued
    }
  }

  return {
    ...account,
    holdings,
    accruedDividends,
    cash: account.cash + paidInCash,
    // Without an active sweep rule nothing is saved up, so a new rule does not
    // spend old income at once.
    sweepableDividends:
      paidInCash > 0
        ? isSweeping(state, account.id)
          ? account.sweepableDividends + paidInCash
          : 0
        : account.sweepableDividends,
    stats: { ...account.stats, totalDividends: account.stats.totalDividends + paid },
  }
}
