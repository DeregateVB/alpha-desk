import { ASSETS } from '../data/assets'
import { SECONDS_PER_YEAR } from '../data/config'
import type { AssetDefinition, GameState } from '../types/game'
import { getNetYield } from './dividends'
import { getModifiers } from './modifiers'
import { maxAffordableShares } from './trading'
import { getUpkeepPerMinute } from './upkeep'

/** Derived values for the UI, so that components never do game math. */

export interface HudView {
  netWorth: number
  cash: number
  /** At 1x speed. */
  dividendsPerMinute: number
  /** Dividends divided by upkeep. 1 = 100%, also when there is no upkeep. */
  overheadCoverage: number
}

export interface MarketRow {
  def: AssetDefinition
  price: number
  /** Change across the sparkline's window. 0.05 = +5%. */
  change: number
  history: readonly number[]
  netYield: number
  dripEnabled: boolean
  shares: number
  value: number
  unrealizedPnl: number
  /** Most whole shares the player can buy now. */
  maxBuy: number
}

export function getHudView(state: GameState): HudView {
  const mods = getModifiers(state)
  let holdingsValue = 0
  let dividendsPerMinute = 0
  for (const def of ASSETS) {
    const shares = state.holdings[def.id]?.shares ?? 0
    const value = shares * (state.assets[def.id]?.price ?? 0)
    holdingsValue += value
    dividendsPerMinute += (value * getNetYield(def, mods) * 60) / SECONDS_PER_YEAR
  }
  const upkeep = getUpkeepPerMinute(state, mods)
  return {
    netWorth: state.cash + holdingsValue,
    cash: state.cash,
    dividendsPerMinute,
    overheadCoverage: upkeep > 0 ? dividendsPerMinute / upkeep : 1,
  }
}

export function getMarketRows(state: GameState): MarketRow[] {
  const mods = getModifiers(state)
  return ASSETS.flatMap((def) => {
    const asset = state.assets[def.id]
    if (!asset) return []
    const holding = state.holdings[def.id]
    const shares = holding?.shares ?? 0
    const value = shares * asset.price
    const start = asset.history[0] ?? asset.price
    return {
      def,
      price: asset.price,
      change: asset.price / start - 1,
      history: [...asset.history, asset.price],
      netYield: getNetYield(def, mods),
      dripEnabled: asset.dripEnabled,
      shares,
      value,
      unrealizedPnl: value - (holding?.costBasis ?? 0),
      maxBuy: maxAffordableShares(asset.price, state.cash, mods),
    }
  })
}
