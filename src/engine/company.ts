import { GOOD_PRICE_PERSISTENCE } from '../data/config'
import type {
  CompanyId,
  CompanyProfile,
  CompanyState,
  GameState,
  GoodsState,
  StockDefinition,
} from '../types/game'
import { getCompanyEffects } from './companyEffects'
import { getGoodPrice, getRecipe } from './goods'

/**
 * The one model behind every company, listed or not, whoever owns it. A company
 * turns the inputs of its recipes into products. All its figures come from
 * `getResults`, so they always agree.
 */

export function createCompanies(
  stocks: readonly StockDefinition[],
): Record<CompanyId, CompanyState> {
  return Object.fromEntries(stocks.map((def) => [def.id, createCompany(def.name, def.company)]))
}

/** Runs normally from the start: the right number of workers and no departments. */
export function createCompany(name: string, profile: CompanyProfile): CompanyState {
  const { productId, revenueAnnual, netMargin } = profile
  return {
    name,
    ownerId: null,
    revenueAnnual,
    netMargin,
    lines: [{ goodId: productId, share: 1, quality: 1, technology: 1, suppliers: {} }],
    workers: null,
    departments: {},
    lossDays: 0,
  }
}

export interface CompanyResults {
  revenueAnnual: number
  costsAnnual: number
  profitAnnual: number
}

/**
 * How a company does right now. `persistence` is the share of today's unusual
 * prices of goods that counts: 1 for the current figures, less for what will last.
 */
export function getResults(
  state: Pick<GameState, 'goods'>,
  company: CompanyState,
  persistence = 1,
): CompanyResults {
  const { capacity: output, overheadAnnual, inputUse } = getCompanyEffects(company)
  // Both are sums of differences from normal. So a good that was removed, or a recipe
  // that does not add up to 1, counts as normal instead of breaking the figures.
  let priceLevel = 1
  let costLevel = output
  for (const { goodId, share } of company.lines) {
    priceLevel += share * persistence * (getGoodPrice(state, goodId) - 1)
    for (const input of getRecipe(goodId)) {
      const price = 1 + persistence * (getGoodPrice(state, input.goodId) - 1)
      const use = inputUse[input.goodId] ?? output
      costLevel += share * input.share * (price * use - output)
    }
  }
  const revenueAnnual = company.revenueAnnual * output * priceLevel
  const costsAnnual =
    company.revenueAnnual * (1 - company.netMargin) * costLevel + overheadAnnual
  return { revenueAnnual, costsAnnual, profitAnnual: revenueAnnual - costsAnnual }
}

/**
 * Remembers the last result of each company. The market asks every tick, but prices
 * of goods change once a day and companies rarely. Both are replaced when they
 * change, never edited, so the same objects always give the same answer.
 */
const lastingProfits = new WeakMap<CompanyState, { goods: GoodsState; profitAnnual: number }>()

/** Per year, without what is unusual about today's prices of goods. */
export function getLastingProfit({ goods }: Pick<GameState, 'goods'>, company: CompanyState): number {
  const known = lastingProfits.get(company)
  if (known?.goods === goods) return known.profitAnnual
  const { profitAnnual } = getResults({ goods }, company, GOOD_PRICE_PERSISTENCE)
  lastingProfits.set(company, { goods, profitAnnual })
  return profitAnnual
}

const getStockCompany = (state: GameState, def: StockDefinition): CompanyState =>
  state.companies[def.id] ?? createCompany(def.name, def.company)

/**
 * What one share is really worth: lasting earnings times the P/E ratio the company
 * had at its base price. Below 0 for a company that loses money. The price is
 * pulled toward it, and nobody may see it exactly: analysts can only estimate it.
 */
export function getFairValue(state: GameState, def: StockDefinition): number {
  const profitAnnual = getLastingProfit(state, getStockCompany(state, def))
  return def.basePrice * (profitAnnual / (def.company.revenueAnnual * def.company.netMargin))
}

/** Public figures, as anyone can look them up. */
export interface CompanyFigures {
  marketCap: number
  revenueAnnual: number
  profitAnnual: number
  earningsPerShare: number
  /** Null for a company that loses money. */
  priceEarnings: number | null
}

export function getCompanyFigures(state: GameState, def: StockDefinition): CompanyFigures {
  const price = state.assets[def.id]?.price ?? def.basePrice
  const { revenueAnnual, profitAnnual } = getResults(state, getStockCompany(state, def))
  const earningsPerShare = profitAnnual / def.company.sharesOutstanding
  return {
    marketCap: price * def.company.sharesOutstanding,
    revenueAnnual,
    profitAnnual,
    earningsPerShare,
    priceEarnings: earningsPerShare > 0 ? price / earningsPerShare : null,
  }
}
