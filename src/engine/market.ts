import {
  COLD_TICKS,
  HISTORY_INTERVAL_TICKS,
  HISTORY_LENGTH,
  MARKET_VOLATILITY,
  MEAN_REVERSION_PER_YEAR,
  PRICE_MOVES_DAYS,
  PRICE_NOISE,
  PRICE_CEILING_MULT,
  PRICE_FLOOR_MULT,
  SECONDS_PER_YEAR,
  TICKS_PER_DAY,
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
import { FORCE_SOURCE_IDS, getForces, type ForceSourceId } from './forces'
import { getGoodPrice } from './goods'
import { getExpectedValue } from './investors'
import { getMarket, type Market } from './listings'
import { forkRng, nextGaussian } from './rng'
import { isFeatureOn } from './switches'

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
  byId: Market['byId'],
  goods: GameState['goods'] = {},
): number {
  if (def.goodId) return clampPrice(def, def.basePrice * getGoodPrice({ goods }, def.goodId))
  let level = 0
  for (const { assetId, weight } of def.constituents) {
    const underlying = byId.get(assetId)
    const price = assets[assetId]?.price
    if (!underlying || price === undefined) continue
    level += weight * (price / underlying.basePrice)
  }
  return clampPrice(def, def.inverse ? def.basePrice / level : def.basePrice * level)
}

/**
 * What can move a price: `earnings` is the way to what investors think it is worth,
 * and the rest is the market, the sector, chance and the forces. `orders` are added by whoever trades.
 */
export type MoveCause = 'earnings' | 'market' | 'sector' | 'chance' | 'orders' | ForceSourceId

const MOVE_FADE = Math.exp(-1 / (PRICE_MOVES_DAYS * TICKS_PER_DAY))
const COLD_FADE = MOVE_FADE ** COLD_TICKS

type OwnCause = Exclude<MoveCause, ForceSourceId | 'orders'>

/** Smaller moves by orders are forgotten, so that a stock nobody trades any more carries none. */
const LEAST_ORDERS = 1e-5

function rememberMoves(
  before: Readonly<Record<string, number>>,
  now: Readonly<Record<OwnCause, number>>,
  drifts: Readonly<Partial<Record<ForceSourceId, number>>>,
  years: number,
  left: number,
): Record<string, number> {
  const fade = (cause: MoveCause) => (before[cause] ?? 0) * left
  const moves: Record<string, number> = {
    earnings: fade('earnings') + now.earnings,
    market: fade('market') + now.market,
    sector: fade('sector') + now.sector,
    chance: fade('chance') + now.chance,
  }
  const orders = fade('orders')
  if (Math.abs(orders) > LEAST_ORDERS) moves.orders = orders
  for (const id of FORCE_SOURCE_IDS) moves[id] = fade(id) + (drifts[id] ?? 0) * years
  return moves
}

/** Volatility left for the company itself after the moves it shares with others. */
function getOwnVolatility(def: StockDefinition, sectorVolatility: number): number {
  const shared = (def.beta * MARKET_VOLATILITY) ** 2 + sectorVolatility ** 2
  return Math.sqrt(Math.max(0, def.volatility ** 2 - shared))
}

const SECTOR_VOLATILITY: ReadonlyMap<string, number> = new Map(
  SECTORS.map((sector) => [sector.id, sector.volatility]),
)

/** Reused in every step instead of a new set each time. Only `findHot` fills it, and nobody keeps it. */
const hot = new Set<AssetId>()

/**
 * What needs a price in every step: whatever somebody holds, studies or has a contract on, and
 * companies that are in the news or part of a deal. All others can wait a quarter of a second.
 */
export function findHot(state: GameState): ReadonlySet<AssetId> {
  hot.clear()
  const addFirm = ({ accounts, desk, options }: Pick<GameState, 'accounts' | 'desk'> & { options?: GameState['options'] }) => {
    for (const accountId in accounts) for (const id in accounts[accountId]?.holdings) hot.add(id)
    for (const traderId in desk.looks) {
      const subject = desk.looks[traderId]?.subject
      if (subject) hot.add(subject.assetId)
    }
    for (const traderId in desk.sideLooks) for (const { subject } of desk.sideLooks[traderId] ?? []) if (subject) hot.add(subject.assetId)
    for (const { assetId } of options?.contracts ?? []) hot.add(assetId)
  }
  addFirm(state)
  for (const { firm } of state.rivals.list) addFirm(firm)
  for (const { target } of state.events.active) if (target.reach === 'company') hot.add(target.assetId)
  for (const { buyerId, targetId } of state.mergers) hot.add(buyerId).add(targetId)
  return hot
}

/**
 * One step in log price toward what investors think the company is worth. On top
 * come forces with a cause, and a small part of chance: the sum of a move that all
 * stocks share, one that the sector shares and one of its own.
 *
 * Stocks that nobody holds or studies are cold: they take one larger step now and then, which
 * leads to the same price. Whoever owns what never changes the luck of the rest of the world.
 */
export function updateMarket(state: GameState, dt: number, _mods: GameModifiers): GameState {
  const assets: Record<AssetId, AssetState> = { ...state.assets }
  const sampleHistory = state.tick % HISTORY_INTERVAL_TICKS === 0
  const isBeat = state.tick % COLD_TICKS === 0
  const hotIds = isFeatureOn('coldPrices') ? findHot(state) : null
  const market = getMarket(state)
  const getStockForces = getForces(state)
  const fork = forkRng(state.rngState)
  let rngState = fork.own

  const drawNoise = (): number => {
    const noise = nextGaussian(rngState)
    rngState = noise.rngState
    return noise.value
  }
  const setPrice = (id: AssetId, asset: AssetState, price: number, moves = asset.moves) => {
    const history = sampleHistory
      ? [...asset.history, price].slice(-HISTORY_LENGTH)
      : asset.history
    assets[id] = { price, history, moves }
  }

  const marketMove = MARKET_VOLATILITY * drawNoise()
  const sectorMoves = new Map(SECTORS.map(({ id, volatility }) => [id, volatility * drawNoise()]))

  // Stocks first: ETF prices are computed from the new stock prices.
  for (const def of market.stocks) {
    const asset = assets[def.id]
    if (!asset) continue
    const isCold = hotIds !== null && !hotIds.has(def.id)
    if (isCold && !isBeat) {
      if (sampleHistory) setPrice(def.id, asset, asset.price)
      continue
    }
    const years = ((isCold ? COLD_TICKS : 1) * dt) / SECONDS_PER_YEAR
    const expected = clampPrice(def, getExpectedValue(state, def))
    const { driftAnnual, volatilityMult, drifts } = getStockForces(def)
    const swing = PRICE_NOISE * volatilityMult * Math.sqrt(years)
    const ownVolatility = getOwnVolatility(def, SECTOR_VOLATILITY.get(def.sector) ?? 0)
    const earnings = MEAN_REVERSION_PER_YEAR * Math.log(expected / asset.price) * years
    const market = def.beta * marketMove * swing
    const sector = (sectorMoves.get(def.sector) ?? 0) * swing
    const chance = ownVolatility * drawNoise() * swing
    const change = earnings + market + sector + chance + driftAnnual * years
    const moves = { earnings, market, sector, chance }
    const price = clampPrice(def, asset.price * Math.exp(change))
    setPrice(def.id, asset, price, rememberMoves(asset.moves, moves, drifts, years, isCold ? COLD_FADE : MOVE_FADE))
  }
  for (const def of market.etfs) {
    const asset = assets[def.id]
    if (asset && (isBeat || sampleHistory || !hotIds || hotIds.has(def.id))) setPrice(def.id, asset, computeEtfPrice(def, assets, market.byId, state.goods))
  }

  return { ...state, assets, rngState: fork.rngState }
}
