import { ASSETS_BY_ID, ETFS, STOCKS } from '../data/assets'
import {
  HISTORY_INTERVAL_TICKS,
  HISTORY_LENGTH,
  MARKET_VOLATILITY,
  MEAN_REVERSION_PER_YEAR,
  PRICE_CEILING_MULT,
  PRICE_FLOOR_MULT,
  SECONDS_PER_YEAR,
} from '../data/config'
import { SECTORS } from '../data/sectors'
import type {
  AssetDefinition,
  AssetId,
  AssetState,
  EtfDefinition,
  GameModifiers,
  GameState,
  StockDefinition,
} from '../types/game'
import { createCompany, getFairValue } from './company'
import { getForces } from './forces'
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
  def: EtfDefinition,
  assets: Readonly<Record<AssetId, AssetState>>,
): number {
  let level = 0
  for (const { assetId, weight } of def.constituents) {
    const underlying = ASSETS_BY_ID.get(assetId)
    const price = assets[assetId]?.price
    if (!underlying || price === undefined) continue
    level += weight * (price / underlying.basePrice)
  }
  return clampPrice(def, def.inverse ? def.basePrice / level : def.basePrice * level)
}

/** Volatility left for the company itself after the moves it shares with others. */
function getOwnVolatility(def: StockDefinition, sectorVolatility: number): number {
  const shared = (def.beta * MARKET_VOLATILITY) ** 2 + sectorVolatility ** 2
  return Math.sqrt(Math.max(0, def.volatility ** 2 - shared))
}

const SECTOR_VOLATILITY: ReadonlyMap<string, number> = new Map(
  SECTORS.map((sector) => [sector.id, sector.volatility]),
)

const OWN_VOLATILITY: ReadonlyMap<AssetId, number> = new Map(
  STOCKS.map((def) => [def.id, getOwnVolatility(def, SECTOR_VOLATILITY.get(def.sector) ?? 0)]),
)

/**
 * One step of a random walk in log price that is pulled toward the fair value of
 * the company. The walk is the sum of a move that all stocks share, one that the
 * sector shares and one of its own. Forces add a drift and scale the swings.
 */
export function updateMarket(state: GameState, dt: number, _mods: GameModifiers): GameState {
  const assets: Record<AssetId, AssetState> = { ...state.assets }
  const sampleHistory = state.tick % HISTORY_INTERVAL_TICKS === 0
  const years = dt / SECONDS_PER_YEAR
  const getStockForces = getForces(state)
  let rngState = state.rngState

  const drawNoise = (): number => {
    const noise = nextGaussian(rngState)
    rngState = noise.rngState
    return noise.value
  }
  const setPrice = (id: AssetId, asset: AssetState, price: number) => {
    const history = sampleHistory
      ? [...asset.history, price].slice(-HISTORY_LENGTH)
      : asset.history
    assets[id] = { ...asset, price, history }
  }

  const marketMove = MARKET_VOLATILITY * drawNoise()
  const sectorMoves = new Map(SECTORS.map(({ id, volatility }) => [id, volatility * drawNoise()]))

  // Stocks first: ETF prices are computed from the new stock prices.
  for (const def of STOCKS) {
    const asset = assets[def.id]
    if (!asset) continue
    const company = state.companies[def.id] ?? createCompany(def)
    const fairValue = clampPrice(def, getFairValue(def, company))
    const { driftAnnual, volatilityMult } = getStockForces(def)
    const pull = MEAN_REVERSION_PER_YEAR * Math.log(fairValue / asset.price)
    const move =
      def.beta * marketMove +
      (sectorMoves.get(def.sector) ?? 0) +
      (OWN_VOLATILITY.get(def.id) ?? 0) * drawNoise()
    const change = (pull + driftAnnual) * years + move * volatilityMult * Math.sqrt(years)
    setPrice(def.id, asset, clampPrice(def, asset.price * Math.exp(change)))
  }
  for (const def of ETFS) {
    const asset = assets[def.id]
    if (asset) setPrice(def.id, asset, computeEtfPrice(def, assets))
  }

  return { ...state, assets, rngState }
}
