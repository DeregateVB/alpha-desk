import { ASSETS_BY_ID, ETFS, STOCKS } from '../data/assets'
import { createMembers } from '../data/funds'
import { listStock } from '../data/stocks'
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
  const { added, removed, funds } = listings
  const stocks = [
    ...STOCKS.filter(({ id }) => !Object.hasOwn(removed, id)),
    ...added.map((listing) => ({
      ...listStock(listing),
      // There is no image of a company that was not there when the game was made.
      spriteId: `sector-${listing.sector}`,
    })),
  ]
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
