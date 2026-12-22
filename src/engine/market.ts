import { ASSETS, ASSETS_BY_ID } from '../data/assets'
import {
  HISTORY_INTERVAL_TICKS,
  HISTORY_LENGTH,
  MEAN_REVERSION_PER_YEAR,
  PRICE_CEILING_MULT,
  PRICE_FLOOR_MULT,
  SECONDS_PER_YEAR,
} from '../data/config'
import type {
  AssetDefinition,
  AssetId,
  AssetState,
  GameModifiers,
  GameState,
  MarketRegime,
} from '../types/game'
import { getRegime } from './macro'
import { nextGaussian } from './rng'

/** Always returns a finite price between the asset's floor and ceiling. */
export function clampPrice(def: AssetDefinition, price: number): number {
  if (!Number.isFinite(price)) return def.basePrice
  const floor = def.basePrice * PRICE_FLOOR_MULT
  const ceiling = def.basePrice * PRICE_CEILING_MULT
  return Math.min(ceiling, Math.max(floor, price))
}

/**
 * Index level: basePrice times the weighted growth of each constituent. An
 * inverse fund divides by that growth, so it gains when they fall.
 */
export function computeEtfPrice(
  def: AssetDefinition,
  assets: Readonly<Record<AssetId, AssetState>>,
): number {
  let level = 0
  for (const { assetId, weight } of def.constituents ?? []) {
    const underlying = ASSETS_BY_ID.get(assetId)
    const price = assets[assetId]?.price
    if (!underlying || price === undefined) continue
    level += weight * (price / underlying.basePrice)
  }
  return clampPrice(def, def.inverse ? def.basePrice / level : def.basePrice * level)
}

/**
 * One step of a random walk in log price that is pulled back to basePrice. The
 * market regime adds a drift and scales the swings.
 */
function stepStockPrice(
  def: AssetDefinition,
  regime: MarketRegime,
  price: number,
  dt: number,
  noise: number,
): number {
  const years = dt / SECONDS_PER_YEAR
  const pull = MEAN_REVERSION_PER_YEAR * Math.log(def.basePrice / price) * years
  const drift = regime.driftAnnual * years
  const shock = def.volatility * regime.volatilityMult * Math.sqrt(years) * noise
  return clampPrice(def, price * Math.exp(pull + drift + shock))
}

export function updateMarket(state: GameState, dt: number, _mods: GameModifiers): GameState {
  const assets: Record<AssetId, AssetState> = { ...state.assets }
  const sampleHistory = state.tick % HISTORY_INTERVAL_TICKS === 0
  const regime = getRegime(state)
  let rngState = state.rngState

  const setPrice = (id: AssetId, asset: AssetState, price: number) => {
    const history = sampleHistory
      ? [...asset.history, price].slice(-HISTORY_LENGTH)
      : asset.history
    assets[id] = { ...asset, price, history }
  }

  // Stocks first: ETF prices are computed from the new stock prices.
  for (const def of ASSETS) {
    const asset = assets[def.id]
    if (def.kind !== 'stock' || !asset) continue
    const noise = nextGaussian(rngState)
    rngState = noise.rngState
    setPrice(def.id, asset, stepStockPrice(def, regime, asset.price, dt, noise.value))
  }
  for (const def of ASSETS) {
    const asset = assets[def.id]
    if (def.kind !== 'etf' || !asset) continue
    setPrice(def.id, asset, computeEtfPrice(def, assets))
  }

  return { ...state, assets, rngState }
}
