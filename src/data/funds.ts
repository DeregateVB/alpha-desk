import type { Constituent, EtfDefinition, FundListing, FundRule, StockDefinition } from '../types/game'
import { SECTORS } from './sectors'

/**
 * Funds that hold whatever fits their rule, each stock by the size of its company. So a
 * company that joins the stock market gets into them by itself. Append a line to add a
 * fund. Never rename or remove an id that has shipped, because saves refer to it.
 */

const PAYOUT_INTERVAL_TICKS = 420
const BASE_PRICE = 100
/** Every stock is in the fund of its industry. */
const SECTOR_FUND_FEE = 0.003

const SECTOR_TICKERS: Readonly<Record<string, string>> = {
  Technology: 'ADTE',
  Energy: 'ADEN',
  Healthcare: 'ADHE',
  Finance: 'ADFI',
  Consumer: 'ADCN',
  Industrials: 'ADIN',
  Materials: 'ADMA',
  Utilities: 'ADUT',
  'Real Estate': 'ADRE',
  Communication: 'ADCO',
  Semiconductors: 'ADSC',
  'Power Grid': 'ADPG',
  Logistics: 'ADLO',
  Biotech: 'ADBI',
  Aerospace: 'ADAE',
  Staples: 'ADST',
}

const INDEX = 'Index ETF'

export const FUND_LISTINGS: readonly FundListing[] = [
  { id: 'fund-market', ticker: 'ADAL', name: 'Whole Market Fund', sector: INDEX, spriteId: 'asset-adx', expenseRatio: 0.002, rule: {} },
  { id: 'fund-large', ticker: 'ADLG', name: 'Large Companies Fund', sector: INDEX, spriteId: 'asset-adx', expenseRatio: 0.002, rule: { largest: 30 } },
  { id: 'fund-small', ticker: 'ADSM', name: 'Small Companies Fund', sector: INDEX, spriteId: 'asset-adx', expenseRatio: 0.005, rule: { smallest: 60 } },
  { id: 'fund-dividend', ticker: 'ADDV', name: 'Dividend Fund', sector: INDEX, spriteId: 'asset-adx', expenseRatio: 0.003, rule: { minYield: 0.035 } },
  ...SECTORS.map(({ id }) => ({
    id: `fund-${id.toLowerCase().replace(' ', '-')}`,
    ticker: SECTOR_TICKERS[id] ?? `AD${id.slice(0, 2).toUpperCase()}`,
    name: `${id} Fund`,
    // Whoever works on an industry follows its fund too.
    sector: id,
    spriteId: `sector-${id}`,
    expenseRatio: SECTOR_FUND_FEE,
    rule: { sector: id },
  })),
]

type GetPrice = (def: StockDefinition) => number

/** What the whole company costs at a price. */
const getSize = ({ company }: StockDefinition, price: number): number => price * company.sharesOutstanding

/** The stocks that fit the rule at these prices. */
export function chooseMembers(
  stocks: readonly StockDefinition[],
  { sector, minYield = 0, largest, smallest }: FundRule,
  getPrice: GetPrice,
): StockDefinition[] {
  const fitting = stocks
    .filter((def) => (sector === undefined || def.sector === sector) && def.dividendYieldAnnual >= minYield)
    .map((def) => ({ def, size: getSize(def, getPrice(def)) }))
    .sort((a, b) => b.size - a.size)
    .map(({ def }) => def)
  if (largest !== undefined) return fitting.slice(0, largest)
  return smallest !== undefined ? fitting.slice(-smallest) : fitting
}

/**
 * Splits a fund worth `value` base prices between stocks, by the size of each company.
 * Weights count shares at base prices, so they stay right however prices move, and only
 * a stock that joins or leaves needs a new split.
 */
export function splitBySize(
  members: readonly StockDefinition[],
  value: number,
  getPrice: GetPrice,
): Constituent[] {
  const total = members.reduce((sum, def) => sum + getSize(def, getPrice(def)), 0)
  if (total <= 0) return []
  return members.map((def) => ({ assetId: def.id, weight: (value * getSize(def, def.basePrice)) / total }))
}

export const getBasePrice: GetPrice = ({ basePrice }) => basePrice

/** What a fund with a rule holds before anything has happened. */
export const createMembers = (stocks: readonly StockDefinition[], rule: FundRule): Constituent[] =>
  splitBySize(chooseMembers(stocks, rule, getBasePrice), 1, getBasePrice)

export function listFund(
  { id, ticker, name, sector, spriteId, expenseRatio, rule }: FundListing,
  stocks: readonly StockDefinition[],
): EtfDefinition {
  return {
    id,
    ticker,
    name,
    kind: 'etf',
    sector,
    spriteId,
    basePrice: BASE_PRICE,
    constituents: createMembers(stocks, rule),
    rule,
    expenseRatioAnnual: expenseRatio,
    // It pays what its stocks pay. See `getMarket`.
    dividendYieldAnnual: 0,
    payoutIntervalTicks: PAYOUT_INTERVAL_TICKS,
  }
}
