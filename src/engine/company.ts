import { BANKRUPTCY_LOSS_DAYS, GOOD_PRICE_PERSISTENCE } from '../data/config'
import type {
  CompanyId,
  CompanyProfile,
  CompanyState,
  GameState,
  GoodsState,
  StockDefinition,
} from '../types/game'
import { withoutAnswer } from './eventChoices'
import { getCompanyEffects } from './companyEffects'
import { getGoodPrice, getRecipe } from './goods'
import { getLevelPremium, getNeededLevel } from './quality'
import { isFeatureOn } from './switches'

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
    demandAnnual: revenueAnnual,
    leader: null,
    strain: 0,
    trust: 1,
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
  const { capacity: output, premium: ownPremium, overheadAnnual, inputUse } = getCompanyEffects(company)
  // Both are sums of differences from normal. So a good that was removed, or a recipe
  // that does not add up to 1, counts as normal instead of breaking the figures.
  let priceLevel = 1 + ownPremium
  let costLevel = output
  for (const { goodId, share, quality } of company.lines) {
    const premium = getLevelPremium(state.goods, goodId, quality)
    priceLevel += share * (persistence * (getGoodPrice(state, goodId) - 1) + premium)
    for (const input of getRecipe(goodId)) {
      const extra = input.key
        ? getLevelPremium(state.goods, input.goodId, getNeededLevel(quality))
        : 0
      const price = 1 + persistence * (getGoodPrice(state, input.goodId) - 1) + extra
      const use = inputUse[input.goodId] ?? output
      costLevel += share * input.share * (price * use - output)
    }
  }
  const revenueAnnual = company.revenueAnnual * output * priceLevel
  const contracts = isFeatureOn('trade') ? (company.trade?.swing ?? 0) : 0
  const swing = persistence * ((company.groupIncome?.swing ?? 0) + contracts)
  const costsAnnual =
    company.revenueAnnual * (1 - company.netMargin) * costLevel + overheadAnnual - swing
  return { revenueAnnual, costsAnnual, profitAnnual: revenueAnnual - costsAnnual }
}

/**
 * Remembers results by prices of goods and company. The market asks every tick, but prices
 * change once a day and companies rarely. Both are replaced when they change, never edited, so
 * the same objects always give the same answer. A forecast has prices of its own.
 */
type Remembered = WeakMap<GoodsState, WeakMap<CompanyState, number>>
const lastingProfits: Remembered = new WeakMap()
const plainProfits: Remembered = new WeakMap()

function remember(profits: Remembered, goods: GoodsState, company: CompanyState, calculate: () => number): number {
  let byCompany = profits.get(goods)
  if (!byCompany) profits.set(goods, (byCompany = new WeakMap()))
  let profit = byCompany.get(company)
  if (profit === undefined) byCompany.set(company, (profit = calculate()))
  return profit
}

/** Per year, without what is unusual about today: prices of goods, and what was decided for as long as an event lasts. */
export const getLastingProfit = ({ goods }: Pick<GameState, 'goods'>, company: CompanyState): number =>
  remember(lastingProfits, goods, company, () => getResults({ goods }, withoutAnswer(company), GOOD_PRICE_PERSISTENCE).profitAnnual)

/** Per year, with every good at its normal price and without a decision about an event. How wanted its quality is counts. */
export const getPlainProfit = ({ goods }: Pick<GameState, 'goods'>, company: CompanyState): number =>
  remember(plainProfits, goods, company, () => getResults({ goods }, withoutAnswer(company), 0).profitAnnual)

/** What is left of the money that a company can lose before it closes. 1 = all of it. */
export const getReserves = ({ lossDays }: CompanyState): number =>
  Math.max(0, 1 - lossDays / BANKRUPTCY_LOSS_DAYS)

export const getStockCompany = (state: GameState, def: StockDefinition): CompanyState =>
  state.companies[def.id] ?? createCompany(def.name, def.company)

/**
 * What one share is really worth: lasting earnings times the P/E ratio the company
 * had at its base price. Below 0 for a company that loses money. Nobody may see it
 * exactly. The price follows what investors make of the reports, in `investors.ts`.
 */
export const getFairValue = (state: GameState, def: StockDefinition): number =>
  getValueOfProfit(def, getLastingProfit(state, getStockCompany(state, def)))

/** What one share is worth if the company earns this much per year. */
export const getValueOfProfit = (def: StockDefinition, profitAnnual: number): number =>
  (def.basePrice * (profitAnnual / (def.company.revenueAnnual * def.company.netMargin))) / (1 - (def.boughtBack ?? 0))
