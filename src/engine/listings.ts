import { ASSETS_BY_ID, ETFS, STOCKS } from '../data/assets'
import { listStock } from '../data/stocks'
import type {
  AssetDefinition,
  AssetId,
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
  const etfs = ETFS.map((def) => ({ ...def, constituents: funds[def.id] ?? def.constituents }))
  const assets = [...stocks, ...etfs]
  const market = { stocks, etfs, assets, byId: new Map(assets.map((def) => [def.id, def])) }
  markets.set(listings, market)
  return market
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
