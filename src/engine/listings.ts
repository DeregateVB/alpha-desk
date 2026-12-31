import { BOUGHT_BACK_LEFT, MOST_BOUGHT_BACK } from '../data/config'
import { ASSETS_BY_ID, ETFS, STOCKS } from '../data/assets'
import { createMembers } from '../data/funds'
import { listStock } from '../data/listStock'
import type {
  AssetDefinition,
  AssetId,
  Constituent,
  EtfDefinition,
  GameState,
  ListingsState,
  StockDefinition,
} from '../types/game'

/**
 * What can be traded right now. The registry is only where a new game starts:
 * companies join and leave the stock market while it runs. Everything in the
 * engine and the UI asks `getMarket`, never the registry. What happens when a
 * company joins or leaves is in `stockMarket.ts`.
 */

export interface Market {
  stocks: readonly StockDefinition[]
  etfs: readonly EtfDefinition[]
  /** Stocks first, then funds. */
  assets: readonly AssetDefinition[]
  byId: ReadonlyMap<AssetId, AssetDefinition>
}

type HasListings = Pick<GameState, 'listings'>

export const createListings = (): ListingsState => ({ added: [], removed: {}, funds: {} })

/** Built once for each version of the listings, which are replaced and never edited. */
const markets = new WeakMap<ListingsState, Market>()

export function getMarket({ listings }: HasListings): Market {
  const known = markets.get(listings)
  if (known) return known
  const { added, removed, funds, boughtBack } = listings
  const all: StockDefinition[] = [
    ...STOCKS.filter(({ id }) => !Object.hasOwn(removed, id)),
    ...added.map((listing) => ({
      ...listStock(listing),
      // There is no image of a company that was not there when the game was made.
      spriteId: `sector-${listing.sector}`,
    })),
  ]
  const stocks = boughtBack ? all.map((def) => withoutBoughtBack(def, boughtBack[def.id])) : all
  const byStockId = new Map(stocks.map((def) => [def.id, def]))
  const etfs = ETFS.map((def) => {
    const constituents = funds[def.id] ?? getStartingMembers(def, removed)
    // A fund with a rule pays what its stocks pay at their base prices.
    const dividendYieldAnnual = def.rule
      ? getYield(constituents, byStockId)
      : def.dividendYieldAnnual
    return { ...def, constituents, dividendYieldAnnual }
  })
  const assets = [...stocks, ...etfs]
  const market = { stocks, etfs, assets, byId: new Map(assets.map((def) => [def.id, def])) }
  markets.set(listings, market)
  return market
}

/** The same company in fewer shares. Its base price stays, and `getValueOfProfit` shares the profit among fewer. */
function withoutBoughtBack(def: StockDefinition, part: number | undefined): StockDefinition {
  if (!part) return def
  const { company } = def
  return { ...def, boughtBack: part, company: { ...company, sharesOutstanding: company.sharesOutstanding * (1 - part) } }
}

/** The more a company has bought back already, the less it can go on. */
export function buyBack<T extends HasListings>(state: T, id: AssetId, part: number): T {
  const { boughtBack = {} } = state.listings
  const before = boughtBack[id] ?? 0
  const now = before + (1 - before) * part * Math.max(0, 1 - before / MOST_BOUGHT_BACK)
  return { ...state, listings: { ...state.listings, boughtBack: { ...boughtBack, [id]: Math.min(MOST_BOUGHT_BACK, now) } } }
}

/** Pay in shares brings new ones, so little by little a company has as many as before. */
export function issueShares<T extends HasListings>(state: T): T {
  const { boughtBack } = state.listings
  if (!boughtBack || Object.keys(boughtBack).length === 0) return state
  const left = Object.entries(boughtBack).flatMap(([id, part]) => (part * BOUGHT_BACK_LEFT >= 0.001 ? [[id, part * BOUGHT_BACK_LEFT] as const] : []))
  return { ...state, listings: { ...state.listings, boughtBack: Object.fromEntries(left) } }
}

/** A fund that is new to a save may name stocks that were gone before it came. */
const getStartingMembers = (
  { constituents, rule }: EtfDefinition,
  removed: ListingsState['removed'],
): readonly Constituent[] =>
  rule && constituents.some(({ assetId }) => Object.hasOwn(removed, assetId))
    ? createMembers(STOCKS.filter(({ id }) => !Object.hasOwn(removed, id)), rule)
    : constituents

function getYield(
  constituents: readonly Constituent[],
  stocks: ReadonlyMap<AssetId, StockDefinition>,
): number {
  let [paid, total] = [0, 0]
  for (const { assetId, weight } of constituents) {
    const stock = stocks.get(assetId)
    if (!stock) continue
    paid += weight * stock.dividendYieldAnnual
    total += weight
  }
  return total > 0 ? paid / total : 0
}

/** Also knows assets that have left the market, for logs and old news. */
export function getAssetLabel(state: HasListings, id: AssetId): { ticker: string; name: string } {
  const { removed } = state.listings
  return (
    getMarket(state).byId.get(id) ??
    (Object.hasOwn(removed, id) ? removed[id] : undefined) ??
    ASSETS_BY_ID.get(id) ?? { ticker: id, name: id }
  )
}

/** Whether a save may still mention it in a log. */
export const isKnownAsset = (state: HasListings, id: AssetId): boolean =>
  getMarket(state).byId.has(id) || Object.hasOwn(state.listings.removed, id)
