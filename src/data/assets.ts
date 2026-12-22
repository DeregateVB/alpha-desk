import type { AssetDefinition, AssetId } from '../types/game'

/**
 * Append to add content. Never rename or remove an id that has shipped:
 * saves refer to assets by id.
 */
export const ASSETS: readonly AssetDefinition[] = [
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
    expenseRatioAnnual: 0,
    dividendYieldAnnual: 0.01,
    payoutIntervalTicks: 1260,
    dripEnabled: false,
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
    expenseRatioAnnual: 0,
    dividendYieldAnnual: 0.045,
    payoutIntervalTicks: 1260,
    dripEnabled: false,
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
    expenseRatioAnnual: 0,
    dividendYieldAnnual: 0.03,
    payoutIntervalTicks: 1260,
    dripEnabled: false,
  },
  {
    id: 'adx',
    ticker: 'ADX3',
    name: 'Alpha Desk Core Index',
    kind: 'etf',
    sector: 'Index ETF',
    spriteId: 'asset-adx',
    price: 100,
    basePrice: 100,
    volatility: 0,
    constituents: [
      { assetId: 'nova', weight: 0.5 },
      { assetId: 'helio', weight: 0.3 },
      { assetId: 'mercy', weight: 0.2 },
    ],
    expenseRatioAnnual: 0.002,
    // The weighted yield of its constituents.
    dividendYieldAnnual: 0.0245,
    payoutIntervalTicks: 420,
    dripEnabled: false,
  },
  {
    id: 'adxi',
    ticker: 'ADXI',
    name: 'Alpha Desk Inverse Index',
    kind: 'etf',
    sector: 'Inverse ETF',
    spriteId: 'asset-adxi',
    price: 100,
    basePrice: 100,
    volatility: 0,
    inverse: true,
    constituents: [
      { assetId: 'nova', weight: 0.5 },
      { assetId: 'helio', weight: 0.3 },
      { assetId: 'mercy', weight: 0.2 },
    ],
    expenseRatioAnnual: 0.009,
    dividendYieldAnnual: 0,
    payoutIntervalTicks: 420,
    dripEnabled: false,
  },
]

export const ASSETS_BY_ID: ReadonlyMap<AssetId, AssetDefinition> = new Map(
  ASSETS.map((asset) => [asset.id, asset]),
)
