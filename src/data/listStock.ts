import type { StockDefinition, StockListing } from '../types/game'
import { getUsualTags } from './tags'

/** Turns a line of the stock list into a stock. */

const BILLION = 1_000_000_000
const PAYOUT_INTERVAL_TICKS = 1260

export function listStock(listing: StockListing): StockDefinition {
  const { id, ticker, name, sector, basePrice, netMargin, volatility, beta } = listing
  const marketCap = listing.marketCapBn * BILLION
  return {
    id,
    ticker,
    name,
    kind: 'stock',
    sector,
    spriteId: `asset-${id}`,
    price: listing.price ?? basePrice,
    basePrice,
    volatility,
    beta,
    ...(listing.floatShare !== undefined && { floatShare: listing.floatShare }),
    company: {
      productId: listing.product,
      sharesOutstanding: marketCap / basePrice,
      revenueAnnual: marketCap / listing.priceEarnings / netMargin,
      netMargin,
    },
    tags: listing.tags ?? getUsualTags(listing),
    ...(listing.hqRegion !== undefined && { hqRegion: listing.hqRegion }),
    expenseRatioAnnual: 0,
    dividendYieldAnnual: listing.dividendYield,
    payoutIntervalTicks: PAYOUT_INTERVAL_TICKS,
  }
}
