import { STAKE_SALE_COST, TAKEOVER_CHOICES, TAKEOVER_PREMIUM, TICKS_PER_DAY } from '../data/config'
import { TRANSPORT_ID } from '../data/goods'
import { SUPPLY_SAVING } from '../data/skillCurves'
import type {
  AccountId,
  CompanyId,
  CompanyState,
  GameModifiers,
  GameState,
  GoodId,
  GroupIncome,
  StockDefinition,
} from '../types/game'
import { FIRM_ID, getAccount } from './accounts'
import { getLastingProfit, getPlainProfit, getResults } from './company'
import { getCompanyEffects } from './companyEffects'
import { readCurve } from './decision'
import { runExtraMoney, withoutExtraMoney } from './extraMoney'
import { getMainCompany } from './factory'
import { getOwnFreightAnnual } from './freight'
import { getNeed } from './goods'
import { getDemand, getPace } from './growth'
import { getCompanyFigures } from './investors'
import { getMarket } from './listings'
import { createManagement, getManagementModifiers, runManagement } from './management'
import { getContractIncome, getNeededAnnual, getYearsLeft } from './materials'
import { getControl } from './ownership'
import { getLineQuality } from './quality'
import { getAskedPrice, getPrivateWorth } from './stakes'
import { getAvailableShares, getFloat } from './supply'
import { getAverageImpact } from './trading'
import { isFeatureOn } from './switches'

/**
 * Companies that belong to the player's company. They run like all others, and their
 * owner gets what they earn. Who runs them is in `management.ts`.
 */

interface Subsidiary {
  id: CompanyId
  company: CompanyState
}

/** Many ask for them on the same day, so all companies are looked through only once. */
const subsidiaries = new WeakMap<GameState['companies'], readonly Subsidiary[]>()

export function getSubsidiaries({ companies }: Pick<GameState, 'companies'>): readonly Subsidiary[] {
  const known = subsidiaries.get(companies)
  if (known) return known
  const found = Object.entries(companies)
    .filter(([id, { ownerId }]) => ownerId !== null && getControl(companies, id) === 'subsidiary')
    .map(([id, company]) => ({ id, company }))
  subsidiaries.set(companies, found)
  return found
}

// Taking over a company ------------------------------------------------------------------

/** What a company is to another one: it makes one of its inputs, or the same product. */
export type Relation = 'supplier' | 'rival'

export function getRelation(owner: CompanyState, company: CompanyState): Relation | null {
  const makes = new Set(company.lines.map(({ goodId }) => goodId))
  if (owner.lines.some(({ goodId }) => makes.has(goodId))) return 'rival'
  const isNeeded = [...makes].some((made) => owner.lines.some(({ goodId }) => getNeed(goodId, made) > 0))
  return isNeeded ? 'supplier' : null
}

export interface TakeoverOffer {
  id: CompanyId
  company: CompanyState
  relation: Relation
  price: number
  /** What everyone can see: its last report if it has a stock. */
  revenueAnnual: number
  profitAnnual: number
  /** Change of its sales per year. 0.05 = +5%. */
  growth: number
  /** What the shareholders get. Null for a company without a stock. */
  tender: Tender | null
}

/** An offer to everyone who holds shares of a company. */
export interface Tender {
  /** What each share costs. */
  payout: number
  /** What each share of these accounts costs instead. */
  exceptions: Record<AccountId, number>
  /** For all shares together. */
  cost: number
}

/**
 * Everyone gets the same: the average price of buying all shares that are left, one by
 * one. Only the trading firm gets what selling its shares would bring, because it knows
 * of the plan. Otherwise it could buy first and take the premium out of the company.
 */
export function getTender(state: GameState, def: StockDefinition): Tender {
  const price = state.assets[def.id]?.price ?? def.basePrice
  const float = getFloat(def)
  const own = getAccount(state, FIRM_ID)?.holdings[def.id]?.shares ?? 0
  const payout = price * getAverageImpact(getAvailableShares(state, def), float)
  const ownPayout = price * getAverageImpact(-own, float)
  return {
    payout,
    exceptions: { [FIRM_ID]: ownPayout },
    cost: (def.company.sharesOutstanding - own) * payout + own * ownPayout,
  }
}

type ReadDemand = ReturnType<typeof getDemand>

/**
 * Null for a company that is not for sale. The owners of one without a stock name a price,
 * and shareholders sell to whoever offers enough.
 */
export function getTakeoverOffer(
  state: GameState,
  id: CompanyId,
  readDemand: ReadDemand = getDemand(state),
): TakeoverOffer | null {
  const main = getMainCompany(state)
  const company = Object.hasOwn(state.companies, id) ? state.companies[id] : undefined
  if (!main || !company || company.ownerId !== null) return null
  // Nobody can buy all of a company while a part of it belongs to someone else.
  if (state.stakes.some(({ companyId }) => companyId === id)) return null
  const relation = getRelation(main.company, company)
  if (!relation) return null
  const offer = { id, company, relation }
  const def = getMarket(state).byId.get(id)
  if (def?.kind === 'stock') {
    const { revenueAnnual, profitAnnual, growthAnnual } = getCompanyFigures(state, def)
    const tender = getTender(state, def)
    return { ...offer, price: tender.cost, revenueAnnual, profitAnnual, growth: growthAnnual, tender }
  }
  const { pace } = getPace(company, readDemand(company, id))
  // What everyone can see. A price that knew more would give away how good the company is.
  const price = getAskedPrice(state, company, pace) * TAKEOVER_PREMIUM
  if (price <= 0) return null
  const { revenueAnnual, profitAnnual } = getResults(state, company)
  return { ...offer, price, revenueAnnual, profitAnnual, growth: Math.expm1(pace), tender: null }
}

/**
 * The largest ones that the company can pay for, and the next one to save for. The
 * cheapest one with a stock is always there, as a goal for later.
 */
export function getTakeoverOffers(state: GameState, relation: Relation): TakeoverOffer[] {
  const main = getMainCompany(state)
  if (!main) return []
  const cash = getAccount(state, main.id)?.cash ?? 0
  const readDemand = getDemand(state)
  const offers = Object.keys(state.companies)
    .flatMap((id) => getTakeoverOffer(state, id, readDemand) ?? [])
    .filter((offer) => offer.relation === relation)
    .sort((a, b) => a.price - b.price)
  const affordable = offers.filter(({ price }) => price <= cash).length
  const start = Math.min(affordable + 1 - TAKEOVER_CHOICES, offers.length - TAKEOVER_CHOICES)
  const listed = offers.find(({ tender }) => tender)
  const choices = offers.slice(Math.max(0, start)).slice(0, TAKEOVER_CHOICES)
  return !listed || choices.some(({ tender }) => tender) ? choices : [...choices, listed]
}

/**
 * What selling a subsidiary brings now. Buyers pay no more for its profit than the owner
 * did, or it would be free money to buy a stock that is cheap for its sector.
 */
export function getSaleValue(state: GameState, sold: CompanyState): number {
  const company = withoutExtraMoney(sold)
  const profit = getLastingProfit(state, company)
  // A mine only earns until it is empty.
  const multiple = Math.min(
    company.management?.paidMultiple ?? Infinity,
    getYearsLeft(company) ?? Infinity,
  )
  const limit = profit > 0 ? profit * multiple : 0
  return Math.max(0, Math.min(getPrivateWorth(state, company), limit)) * (1 - STAKE_SALE_COST)
}

// Buying from them ------------------------------------------------------------------------

/** The company with a fixed supplier for one input, or with none for null. */
export const withSupplier = (
  owner: CompanyState,
  goodId: GoodId,
  supplierId: CompanyId | null,
): CompanyState => ({
  ...owner,
  lines: owner.lines.map((line) => {
    if (getNeed(line.goodId, goodId) <= 0) return line
    const { [goodId]: _before, ...suppliers } = line.suppliers
    return {
      ...line,
      suppliers: supplierId === null ? suppliers : { ...suppliers, [goodId]: supplierId },
    }
  }),
})

/** Whether a company would have to make worse products with this supplier. */
export const lowersQuality = (
  { companies }: Pick<GameState, 'companies'>,
  owner: CompanyState,
  goodId: GoodId,
  supplierId: CompanyId,
): boolean =>
  withSupplier(owner, goodId, supplierId).lines.some(
    (line, index) =>
      getLineQuality(companies, line) <
      getLineQuality(companies, withSupplier(owner, goodId, null).lines[index] ?? line),
  )

export interface Supply {
  goodId: GoodId
  /** What the owner spends on this input per year. */
  neededAnnual: number
  /** How much of that the subsidiary can deliver. */
  deliveredAnnual: number
  /** What the owner saves. Below 0 if it is delivered badly. */
  savedAnnual: number
}

/** Goods that the owner needs and the company makes, whether it buys them there or not. */
export function getSupplies(owner: CompanyState, company: CompanyState): Supply[] {
  const saving = readCurve(SUPPLY_SAVING, company.leader?.skill ?? 0)
  const { supplyMult } = getManagementModifiers(company)
  return company.lines.flatMap(({ goodId, share }) => {
    if (!owner.lines.some((line) => getNeed(line.goodId, goodId) > 0)) return []
    // Nothing yet for a factory that is still being built.
    const neededAnnual = Math.max(
      0,
      getNeededAnnual(owner, goodId) -
        (goodId === TRANSPORT_ID ? getOwnFreightAnnual(owner, getCompanyEffects(owner).capacity) : 0),
    )
    const deliveredAnnual = Math.min(neededAnnual, company.revenueAnnual * share)
    // Working closely together also makes bad deliveries less bad.
    const rate = saving > 0 ? saving * supplyMult : saving / supplyMult
    return [{ goodId, neededAnnual, deliveredAnnual, savedAnnual: deliveredAnnual * rate }]
  })
}

export const buysFrom = ({ lines }: CompanyState, goodId: GoodId, supplierId: CompanyId): boolean =>
  lines.some(({ suppliers }) => suppliers[goodId] === supplierId)

/** What a subsidiary brings its owner per year. */
export const getGroupIncome = (
  state: Pick<GameState, 'goods'>,
  owner: CompanyState,
  id: CompanyId,
  company: CompanyState,
): Omit<GroupIncome, 'contracts'> => ({
  profit: getPlainProfit(state, company),
  swing: getResults(state, company).profitAnnual - getPlainProfit(state, company),
  supply: getSupplies(owner, company)
    .filter(({ goodId }) => buysFrom(owner, goodId, id))
    .reduce((sum, { savedAnnual }) => sum + savedAnnual, 0),
})

const NO_INCOME: GroupIncome = { profit: 0, supply: 0, contracts: 0, swing: 0 }

// Every day -------------------------------------------------------------------------------

/**
 * Once per market day: the people of each subsidiary do their work, and its owner hears
 * what it earns. `runFactories` then pays that with everything else. A company that got
 * free keeps its leader, and nobody follows its team any more.
 */
export function runSubsidiaries(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const changed: Record<CompanyId, CompanyState> = {}
  const incomes = new Map<CompanyId, GroupIncome>()
  for (const [id, before] of Object.entries(state.companies)) {
    if (!before.management && before.ownerId === null) continue
    if (!isFeatureOn('subsidiaries')) break
    if (getControl(state.companies, id) !== 'subsidiary') {
      const { management: _gone, ...free } = before
      if (before.management) changed[id] = free
      continue
    }
    // Only a broken save has a subsidiary without anyone to run it.
    const management =
      before.management ?? createManagement(id, before.leader, state.tick, state.tick)
    const company = runExtraMoney(state, runManagement(state, { ...before, management }))
    changed[id] = company
    const owner = before.ownerId === null ? undefined : state.companies[before.ownerId]
    if (!owner || before.ownerId === null) continue
    const { profit, supply, swing } = getGroupIncome(state, owner, id, company)
    const sum = incomes.get(before.ownerId) ?? NO_INCOME
    incomes.set(before.ownerId, {
      ...sum,
      profit: sum.profit + profit,
      supply: sum.supply + supply,
      swing: sum.swing + swing,
    })
  }
  for (const [id, company] of Object.entries(state.companies)) {
    if (!company.contracts || !isFeatureOn('materials')) continue
    const { contracts, swing } = getContractIncome(state, company)
    const sum = incomes.get(id) ?? NO_INCOME
    incomes.set(id, { ...sum, contracts, swing: sum.swing + swing })
  }
  for (const [id, before] of Object.entries(state.companies)) {
    const groupIncome = incomes.get(id)
    if (groupIncome) changed[id] = { ...(changed[id] ?? before), groupIncome }
    else if (before.groupIncome) {
      const { groupIncome: _gone, ...alone } = changed[id] ?? before
      changed[id] = alone
    }
  }
  if (Object.keys(changed).length === 0) return state
  return { ...state, companies: { ...state.companies, ...changed } }
}
