import { COMMODITY_BY_GOOD } from '../../data/commodities'
import type { CommodityState } from '../../types/game'
import { ETFS } from '../../data/assets'
import { GUIDANCE_LIMIT, HISTORY_LENGTH, MAX_QUALITY, MOST_BOUGHT_BACK, TICKS_PER_DAY } from '../../data/config'
import { GOODS_BY_ID } from '../../data/goods'
import { REGIMES_BY_ID } from '../../data/regimes'
import { SECTORS } from '../../data/sectors'
import type {
  AssetId,
  AssetState,
  CatalystKind,
  Constituent,
  GameState,
  GoodQuality,
  GoodsState,
  GoodState,
  ListingsState,
  Merger,
  MacroState,
  StockListing,
  TradeContract,
} from '../../types/game'
import { clampGoodPrice, createGoods } from '../goods'
import { getMarket } from '../listings'
import type { Market } from '../listings'
import { createMacroState } from '../macro'
import { clampPrice, computeEtfPrice } from '../market'
import { complete, isRecord, toNumber, toRecord } from './raw'
import type { RawRecord } from './raw'

/** The stock market and goods. */

/** A save without a usable market cycle starts one at its current tick. */
export function hydrateMacro(raw: unknown, tick: number): MacroState {
  const saved = toRecord(raw)
  const regime = REGIMES_BY_ID.get(String(saved.regimeId))
  if (!regime) return createMacroState(tick)
  const latest = tick + regime.maxDays * TICKS_PER_DAY
  return {
    regimeId: regime.id,
    startedTick: Math.min(tick, toNumber(saved.startedTick, tick, 0)),
    shiftTick: Math.min(latest, toNumber(saved.shiftTick, latest, tick)),
  }
}

/**
 * Stocks that joined and left during this game. A listing that is not sound is
 * dropped, and its company goes on without a stock.
 */
export function hydrateListings(raw: unknown): ListingsState {
  const saved = toRecord(raw)
  const removed: ListingsState['removed'] = {}
  for (const [id, entry] of Object.entries(toRecord(saved.removed))) {
    const { ticker, name, closed } = toRecord(entry)
    const { sector, tick } = toRecord(closed)
    removed[id] = {
      ticker: typeof ticker === 'string' ? ticker : id,
      name: typeof name === 'string' ? name : id,
      ...(typeof sector === 'string' && { closed: { sector, tick: toNumber(tick, 0, 0) } }),
    }
  }

  const added: StockListing[] = []
  for (const entry of Array.isArray(saved.added) ? saved.added : []) {
    // Checked right here, before anything reads it.
    const listing = toRecord(entry) as unknown as StockListing
    if (!isSoundListing(listing)) continue
    if (getMarket({ listings: { added, removed, funds: {} } }).byId.has(listing.id)) continue
    added.push(listing)
  }

  const { byId } = getMarket({ listings: { added, removed, funds: {} } })
  const funds: ListingsState['funds'] = {}
  for (const { id } of ETFS) {
    const entries = toRecord(saved.funds)[id]
    if (!Array.isArray(entries)) continue
    const constituents = entries.flatMap((entry): Constituent[] => {
      const { assetId, weight } = toRecord(entry)
      if (typeof assetId !== 'string' || byId.get(assetId)?.kind !== 'stock') return []
      return toNumber(weight, 0, 0) > 0 ? [{ assetId, weight: Number(weight) }] : []
    })
    // An empty fund is one that lost its last stock.
    if (constituents.length > 0 || entries.length === 0) funds[id] = constituents
  }
  const boughtBack: NonNullable<ListingsState['boughtBack']> = {}
  for (const [id, part] of Object.entries(toRecord(saved.boughtBack))) {
    if (byId.get(id)?.kind === 'stock' && toNumber(part, 0, 0) > 0) boughtBack[id] = Math.min(MOST_BOUGHT_BACK, Number(part))
  }
  return { added, removed, funds, ...(isRecord(saved.boughtBack) && { boughtBack }) }
}

function isSoundListing(listing: StockListing): boolean {
  const { id, ticker, name, sector, product, price, beta, dividendYield } = listing
  const { basePrice, marketCapBn, priceEarnings, netMargin, volatility, floatShare = 1 } = listing
  return (
    [id, ticker, name, product].every((text) => typeof text === 'string' && text !== '') &&
    SECTORS.some((s) => s.id === sector) &&
    [price ?? basePrice, basePrice, marketCapBn, priceEarnings, netMargin, volatility, floatShare].every(
      (value) => Number.isFinite(value) && value > 0,
    ) &&
    floatShare <= 1 &&
    [beta, dividendYield].every((value) => Number.isFinite(value) && value >= 0)
  )
}

export function hydrateAssets(raw: unknown, { assets: all, etfs, byId }: Market): Record<AssetId, AssetState> {
  const saved = toRecord(raw)
  const assets: Record<AssetId, AssetState> = {}
  for (const def of all) {
    const fallback = def.kind === 'stock' ? def.price : def.basePrice
    const asset = toRecord(saved[def.id])
    const price = clampPrice(def, toNumber(asset.price, fallback))
    const history = (Array.isArray(asset.history) ? asset.history : [])
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0)
      .slice(-HISTORY_LENGTH)
    const moves = Object.fromEntries(
      Object.entries(toRecord(asset.moves)).filter(([, move]) => Number.isFinite(move)),
    ) as AssetState['moves']
    assets[def.id] = { price, history: history.length > 0 ? history : [price], moves }
  }
  for (const def of etfs) {
    const asset = assets[def.id]
    // Only a fund that is new to this save has no price yet. The next tick works out all others.
    if (!asset || isRecord(saved[def.id])) continue
    asset.price = computeEtfPrice(def, assets, byId)
    asset.history = [asset.price]
  }
  return assets
}

export function hydrateGoods(raw: unknown): GoodsState {
  const saved = toRecord(raw)
  const goods = createGoods()
  for (const [id, good] of Object.entries(goods)) {
    const { price, quality, buyers } = toRecord(saved[id])
    const { annual, shortage } = toRecord(buyers)
    goods[id] = complete<GoodState>({
      price: clampGoodPrice(toNumber(price, good.price)),
      quality: isRecord(quality) ? hydrateQuality(quality) : undefined,
      buyers:
        toNumber(annual, 0, 0) > 0
          ? { annual: toNumber(annual, 0, 0), shortage: toNumber(shortage, 0) }
          : good.buyers,
    })
  }
  return goods
}

function hydrateQuality({ usual, margin, record, pressure }: RawRecord): GoodQuality {
  return {
    usual: Math.min(MAX_QUALITY, toNumber(usual, 1, 1)),
    margin: Math.min(1, toNumber(margin, 0, 0)),
    record: Math.min(MAX_QUALITY, Math.floor(toNumber(record, 1, 1))),
    pressure: (Array.isArray(pressure) ? pressure : [])
      .slice(0, MAX_QUALITY)
      .map((value) => Math.min(1, toNumber(value, 0, -1))),
  }
}

const clampGuidance = (value: number): number => Math.min(GUIDANCE_LIMIT, Math.max(-GUIDANCE_LIMIT, value))

const CATALYSTS: readonly CatalystKind[] = ['beat', 'miss', 'guidanceUp', 'guidanceCut', 'buyback', 'rumour', 'deal']
const isCatalyst = (value: unknown): value is CatalystKind => CATALYSTS.some((kind) => kind === value)

/** A stock without a sound report is seen as it is until the next one. */
export function hydrateReports(raw: unknown, now: number, { stocks }: Market): GameState['reports'] {
  const saved = toRecord(raw)
  const reports: GameState['reports'] = {}
  for (const { id } of stocks) {
    const { tick, revenueAnnual, profitAnnual, troubleAnnual, growthAnnual, reserves, guidance, guidanceDelta, surpriseBps, catalystKind } = toRecord(saved[id])
    const numbers = [tick, revenueAnnual, profitAnnual, growthAnnual]
    if (!numbers.every((n) => Number.isFinite(n)) || Number(tick) > now) continue
    reports[id] = {
      tick: Number(tick),
      revenueAnnual: Number(revenueAnnual),
      profitAnnual: Number(profitAnnual),
      troubleAnnual: toNumber(troubleAnnual, 0, 0),
      growthAnnual: Number(growthAnnual),
      reserves: Math.min(1, Math.max(0, toNumber(reserves, 1))),
      // Reports from before companies said anything about the future have none of these.
      ...(Number.isFinite(guidance) && { guidance: clampGuidance(Number(guidance)) }),
      ...(Number.isFinite(guidanceDelta) && { guidanceDelta: Number(guidanceDelta) }),
      ...(Number.isFinite(surpriseBps) && { surpriseBps: Number(surpriseBps) }),
      ...(isCatalyst(catalystKind) && { catalystKind }),
    }
  }
  return reports
}

/** Stocks that are newer than a save bring their own buyers, or they would crowd out the others. */
export function bringBuyers(goods: GoodsState, rawCompanies: unknown, { stocks }: Market): void {
  const saved = toRecord(rawCompanies)
  for (const { id, company } of stocks) {
    const good = goods[company.productId]
    if (Object.hasOwn(saved, id) || !good?.buyers) continue
    const annual = good.buyers.annual + company.revenueAnnual
    goods[company.productId] = { ...good, buyers: { ...good.buyers, annual } }
  }
}

/** Drops deals about stocks that are gone. The companies then go on alone. */
export function hydrateMergers(raw: unknown, { byId }: Market): Merger[] {
  const isStock = (id: unknown): id is string => typeof id === 'string' && byId.get(id)?.kind === 'stock'
  return (Array.isArray(raw) ? raw : []).flatMap((entry): Merger[] => {
    const { reasonId, buyerId, targetId, pay, amount, isRumour, closesTick } = toRecord(entry)
    if (!isStock(buyerId) || !isStock(targetId) || buyerId === targetId) return []
    if (typeof reasonId !== 'string' || (pay !== 'cash' && pay !== 'shares')) return []
    if (toNumber(amount, 0) <= 0) return []
    return [{ reasonId, buyerId, targetId, pay, amount: Number(amount), ...(isRumour === true && { isRumour: true as const }), closesTick: toNumber(closesTick, 0, 0) }]
  })
}

/** Drops contracts of companies that are gone, unless the customer is looking for somebody else already. */
export function hydrateTrade(raw: unknown, companies: GameState['companies']): TradeContract[] {
  const isCompany = (id: unknown): id is string => typeof id === 'string' && Object.hasOwn(companies, id)
  return (Array.isArray(raw) ? raw : []).flatMap((entry): TradeContract[] => {
    const { supplierId, customerId, goodId, volumeAnnual, price, endTick, delivered, owed, isBroken } = toRecord(entry)
    if (typeof supplierId !== 'string' || !isCompany(customerId) || supplierId === customerId) return []
    if (!isCompany(supplierId) && isBroken !== true) return []
    if (typeof goodId !== 'string' || !GOODS_BY_ID.has(goodId) || toNumber(volumeAnnual, 0) <= 0) return []
    return [
      {
        supplierId,
        customerId,
        goodId,
        volumeAnnual: Number(volumeAnnual),
        price: clampGoodPrice(toNumber(price, 1, 0)),
        endTick: toNumber(endTick, 0, 0),
        delivered: Math.min(1, toNumber(delivered, 1, 0)),
        owed: toNumber(owed, 0, 0),
        ...(isBroken === true && { isBroken: true as const }),
      },
    ]
  })
}

/** Shocks of a raw material that no longer exists are dropped. */
export function hydrateCommodities(raw: unknown, defaults: CommodityState): CommodityState {
  const saved = toRecord(raw)
  const shocks = (Array.isArray(saved.shocks) ? saved.shocks : []).flatMap((entry) => {
    const { goodId, title, push, endsTick } = toRecord(entry)
    return typeof goodId === 'string' && COMMODITY_BY_GOOD.has(goodId) && typeof title === 'string'
      ? [{ goodId, title, push: Math.min(1, toNumber(push, 0, -1)), endsTick: toNumber(endsTick, 0, 0) }]
      : []
  })
  return { rngState: toNumber(saved.rngState, defaults.rngState, 0) >>> 0, shocks }
}
