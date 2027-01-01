import { COMMODITIES } from './commodities'
import type { AssetDefinition, AssetId, EtfDefinition, StockDefinition } from '../types/game'
import { FUND_LISTINGS, listFund } from './funds'
import { LISTED_STOCKS } from './stocks'

/** The first three stocks and the stock list. New stocks go in `stocks.ts`. */
export const STOCKS: readonly StockDefinition[] = [
  {
    id: 'nova',
    ticker: 'NOVA',
    name: 'Novacore Systems',
    kind: 'stock',
    sector: 'Technology',
    spriteId: 'asset-nova',
    price: 120,
    basePrice: 120,
    volatility: 0.42,
    beta: 1.3,
    tags: ['data_center'],
    company: { productId: 'electronics', sharesOutstanding: 500_000_000, revenueAnnual: 10_000_000_000, netMargin: 0.2 },
    expenseRatioAnnual: 0,
    dividendYieldAnnual: 0.01,
    payoutIntervalTicks: 1260,
  },
  {
    id: 'helio',
    ticker: 'HELI',
    name: 'Helio Grid Energy',
    kind: 'stock',
    sector: 'Energy',
    spriteId: 'asset-helio',
    price: 64,
    basePrice: 64,
    volatility: 0.28,
    beta: 0.9,
    tags: ['grid_storage'],
    company: { productId: 'power', sharesOutstanding: 400_000_000, revenueAnnual: 20_000_000_000, netMargin: 0.08 },
    expenseRatioAnnual: 0,
    dividendYieldAnnual: 0.045,
    payoutIntervalTicks: 1260,
  },
  {
    id: 'mercy',
    ticker: 'MRCY',
    name: 'Mercy Biolabs',
    kind: 'stock',
    sector: 'Healthcare',
    spriteId: 'asset-mercy',
    price: 38,
    basePrice: 38,
    volatility: 0.2,
    beta: 0.7,
    tags: ['life_science'],
    company: { productId: 'medicine', sharesOutstanding: 200_000_000, revenueAnnual: 2_500_000_000, netMargin: 0.16 },
    expenseRatioAnnual: 0,
    dividendYieldAnnual: 0.03,
    payoutIntervalTicks: 1260,
  },
  ...LISTED_STOCKS,
]

/**
 * New funds go in `funds.ts`, where a rule says what they hold. Only one that always holds
 * the same stocks belongs here.
 */
export const ETFS: readonly EtfDefinition[] = [
  {
    id: 'adx',
    ticker: 'ADX3',
    name: 'Alpha Desk Core Index',
    kind: 'etf',
    sector: 'Index ETF',
    spriteId: 'asset-adx',
    basePrice: 100,
    constituents: [
      { assetId: 'nova', weight: 0.5 },
      { assetId: 'helio', weight: 0.3 },
      { assetId: 'mercy', weight: 0.2 },
    ],
    expenseRatioAnnual: 0.002,
    // The weighted yield of its constituents.
    dividendYieldAnnual: 0.0245,
    payoutIntervalTicks: 420,
  },
  {
    id: 'adxi',
    ticker: 'ADXI',
    name: 'Alpha Desk Inverse Index',
    kind: 'etf',
    sector: 'Inverse ETF',
    spriteId: 'asset-adxi',
    basePrice: 100,
    inverse: true,
    constituents: [
      { assetId: 'nova', weight: 0.5 },
      { assetId: 'helio', weight: 0.3 },
      { assetId: 'mercy', weight: 0.2 },
    ],
    expenseRatioAnnual: 0.009,
    dividendYieldAnnual: 0,
    payoutIntervalTicks: 420,
  },
  ...FUND_LISTINGS.map((listing) => listFund(listing, STOCKS)),
  ...COMMODITIES.map(({ goodId, name, fundId, ticker, sector }): EtfDefinition => ({
    id: fundId,
    ticker,
    name: `${name} Fund`,
    kind: 'etf',
    // Whoever works on this industry follows it too.
    sector,
    spriteId: `sector-${sector}`,
    basePrice: 100,
    constituents: [],
    goodId,
    expenseRatioAnnual: 0.006,
    dividendYieldAnnual: 0,
    payoutIntervalTicks: 420,
  })),
]

/**
 * Everything that can be traded. Never rename or remove an id that has shipped: saves
 * refer to assets by id.
 */
export const ASSETS: readonly AssetDefinition[] = [...STOCKS, ...ETFS]

export const ASSETS_BY_ID: ReadonlyMap<AssetId, AssetDefinition> = new Map(
  ASSETS.map((asset) => [asset.id, asset]),
)

/** Everything a person or rule can cover as a group, funds included. */
export const ASSET_SECTORS: readonly string[] = [...new Set(ASSETS.map((def) => def.sector))]
