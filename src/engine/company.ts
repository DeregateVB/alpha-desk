import { STOCKS } from '../data/assets'
import type { AssetId, CompanyState, GameState, StockDefinition } from '../types/game'

/** The business behind each stock. All figures come from the same few numbers. */

export function createCompanies(): Record<AssetId, CompanyState> {
  return Object.fromEntries(STOCKS.map((def) => [def.id, createCompany(def)]))
}

export function createCompany({ company }: StockDefinition): CompanyState {
  return { revenueAnnual: company.revenueAnnual, netMargin: company.netMargin }
}

const getEps = (def: StockDefinition, { revenueAnnual, netMargin }: CompanyState): number =>
  (revenueAnnual * netMargin) / def.company.sharesOutstanding

/**
 * What one share is really worth: earnings times the P/E ratio the company had
 * at its base price. Below 0 for a company that loses money. The price is pulled
 * toward it, and nobody may see it exactly: analysts can only estimate it.
 */
export function getFairValue(def: StockDefinition, company: CompanyState): number {
  return def.basePrice * (getEps(def, company) / getEps(def, def.company))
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
  const company = state.companies[def.id] ?? createCompany(def)
  const earningsPerShare = getEps(def, company)
  return {
    marketCap: price * def.company.sharesOutstanding,
    revenueAnnual: company.revenueAnnual,
    profitAnnual: company.revenueAnnual * company.netMargin,
    earningsPerShare,
    priceEarnings: earningsPerShare > 0 ? price / earningsPerShare : null,
  }
}
