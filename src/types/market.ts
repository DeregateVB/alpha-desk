import type { CompanyId, GoodId } from './company'

/** What can be traded, and the mood of the market. */

export type AssetId = string

export type AssetKind = 'stock' | 'etf'

export interface Constituent {
  assetId: AssetId
  /** Share of the index at base prices. Weights of one ETF must sum to 1. */
  weight: number
}

interface AssetBase {
  id: AssetId
  ticker: string
  name: string
  sector: string
  spriteId: string
  /**
   * The long-run price of a stock while its business is as in the registry, and
   * the starting level of an ETF. Price limits are relative to it.
   */
  basePrice: number
  /** Annual fund fee, taken out of the dividend yield. 0 for stocks. */
  expenseRatioAnnual: number
  dividendYieldAnnual: number
  payoutIntervalTicks: number
}

/** A business on day one. */
export interface CompanyProfile {
  /** What it makes. Its recipe says what its costs are spent on. */
  productId: GoodId
  revenueAnnual: number
  /** Profit as a share of revenue. Must be above 0 here, but can fall below later. */
  netMargin: number
}

export interface ListedCompanyProfile extends CompanyProfile {
  sharesOutstanding: number
}

/** Static registry entry. Runtime values live in `AssetState` and `CompanyState`. */
export interface StockDefinition extends AssetBase {
  kind: 'stock'
  /** Part of all shares that can be traded. Missing: all of them. */
  floatShare?: number
  /** Part of its shares that it bought back. `sharesOutstanding` is without them. */
  boughtBack?: number
  /** Starting price of a new game. */
  price: number
  /** Total annualised volatility, e.g. 0.3 = 30%, including market and sector. */
  volatility: number
  /** How strongly it moves with the whole market. 1 = just like it. */
  beta: number
  company: ListedCompanyProfile
  /** From `TAGS`, one or two. What it has in common with companies of other industries. */
  tags?: readonly string[]
  /** From `HOME_REGIONS`. Missing: it follows from the id, see `getHomeRegion`. */
  hqRegion?: string
}

/**
 * A stock described the way people talk about it. `listStock` works out the rest.
 * The stock list is written this way, and saves keep new stocks like this too.
 */
export interface StockListing {
  id: string
  ticker: string
  name: string
  /** From `SECTORS`. */
  sector: string
  /** What the company makes, from `GOODS`. Its costs follow from the recipe. */
  product: GoodId
  /** The long-run price. */
  basePrice: number
  /** Starting price, if it starts out cheap or expensive. */
  price?: number
  /** At the base price, in billions of dollars. */
  marketCapBn: number
  /** At the base price. */
  priceEarnings: number
  netMargin: number
  /** See `StockDefinition`. */
  volatility: number
  beta: number
  dividendYield: number
  floatShare?: number
  /** Only to say something else than `getUsualTags`. */
  tags?: readonly string[]
  hqRegion?: string
}

export interface FormerStock {
  ticker: string
  name: string
  /** Only if the company went bankrupt. */
  closed?: { sector: string; tick: number }
}

/** How the stock market differs from the registry it started with. */
export interface ListingsState {
  /** Companies that went public during the game. */
  added: StockListing[]
  /** Stocks that are gone, with what old news and logs still show. */
  removed: Record<AssetId, FormerStock>
  /** Funds that hold other stocks by now than at the start, with everything they hold since. */
  funds: Record<AssetId, Constituent[]>
  /** Part of its shares that each company bought back. Missing: nobody did. */
  boughtBack?: Record<AssetId, number>
}

/** Static registry entry. Its price and swings come from its constituents. */
export interface EtfDefinition extends AssetBase {
  kind: 'etf'
  constituents: readonly Constituent[]
  /** The price moves against the constituents. */
  inverse?: boolean
  /** A fund of a raw material: its price follows this good, and it holds no stocks. */
  goodId?: GoodId
  /** What it holds follows from this. Missing: always the same stocks. */
  rule?: FundRule
}

/** Which stocks a fund holds. Everything that is given has to fit. */
export interface FundRule {
  sector?: string
  /** 0.03 = stocks that pay at least 3% a year. */
  minYield?: number
  /** Only so many of the largest or smallest companies among them. */
  largest?: number
  smallest?: number
}

/** A fund with a rule. `listFund` works out the rest. */
export interface FundListing {
  id: AssetId
  ticker: string
  name: string
  /** An industry, or a kind of fund. */
  sector: string
  spriteId: string
  /** Taken from its dividends, per year. */
  expenseRatio: number
  rule: FundRule
}

export type AssetDefinition = StockDefinition | EtfDefinition

/** Static registry entry: stocks of one sector move together. */
export interface SectorDefinition {
  /** Also the name on screen, and what `sector` of a stock refers to. */
  id: string
  /** Annualised volatility of the moves that all its stocks share. */
  volatility: number
  /** Logo of its stocks while they have no image. See `SpriteFallback`. */
  color: string
  iconPath: string
}

export interface AssetState {
  price: number
  /** Sampled prices, oldest first, for sparkline and % change. */
  history: number[]
  /** What moved the price lately, as log moves by cause. Older moves fade out. */
  moves: Record<string, number>
}

/** What has to be true before one company buys another. */
export type MergerNeed = 'losses' | 'betterProduct' | 'sameProduct'

/** Static registry entry: a reason for a merger. The first that is true counts. */
export interface MergerDefinition {
  id: string
  needs: MergerNeed
  /** With `{buyer}` and `{target}`. */
  reason: string
  /** How often it happens next to the others, for each company that it is true for. Few lose money at a time. */
  weight: number
  /** What holders get on top of today's price. 0.2 = 20%. */
  premium: number
}

/** A deal that everyone knows of, and that is not done yet. */
export interface Merger {
  reasonId: string
  buyerId: CompanyId
  /** The company whose stock goes away. */
  targetId: CompanyId
  pay: 'cash' | 'shares'
  /** For each share: dollars, or shares of the buyer. */
  amount: number
  /** People only talk about it. At `closesTick` it turns out true or not, and nobody knows before. */
  isRumour?: true
  closesTick: number
}

/** What was new about a stock the last time that something was. */
export type CatalystKind = 'beat' | 'miss' | 'guidanceUp' | 'guidanceCut' | 'buyback' | 'rumour' | 'deal'

export type DealState = 'none' | 'rumor' | 'pending'

/** What a company said in its last report. Investors know no more than this. */
export interface CompanyReport {
  tick: number
  revenueAnnual: number
  /** Lasting profit at normal prices of goods, which everyone can look up. */
  profitAnnual: number
  /** Part of the costs that comes from lost trust. Most of it passes. */
  troubleAnnual: number
  /** What is left of the money it can lose before it closes, see `getReserves`. Missing: all of it. */
  reserves?: number
  /** Yearly growth of the revenue since the report before, as a log. 0.1 = about 10%. */
  growthAnnual: number
  /** Growth per year that it expects on top, as a log, from orders that it could not fill yet. Missing: none. */
  guidance?: number
  /** How much of that is new since the report before. */
  guidanceDelta?: number
  /** How far the report was from what investors thought. 100 = the stock is worth 1% more. */
  surpriseBps?: number
  /** What the report was about. Missing: nothing new. */
  catalystKind?: CatalystKind
}

/** Static registry entry: a mood of the whole market. */
export interface MarketRegime {
  id: string
  name: string
  description: string
  /** Which way stocks lean. */
  tone: 'up' | 'down'
  /** The regime that follows. */
  nextId: string
  /** Added to the yearly log return of every stock. */
  driftAnnual: number
  volatilityMult: number
  /** What all companies can sell, compared with normal. A little above 1 on average, because some always have trouble. */
  demandMult: number
  /** Length in market days, drawn evenly between the two. */
  minDays: number
  maxDays: number
}

export interface MacroState {
  regimeId: string
  startedTick: number
  /** When the next regime starts. The UI may only show it as a forecast. */
  shiftTick: number
}
