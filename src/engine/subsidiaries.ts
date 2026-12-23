import { TAKEOVER_CHOICES, TAKEOVER_PREMIUM, TICKS_PER_DAY } from '../data/config'
import { SUPPLY_SAVING } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyState,
  GameModifiers,
  GameState,
  GoodId,
  GroupIncome,
} from '../types/game'
import { getAccount } from './accounts'
import { getLastingProfit } from './company'
import { getCompanyEffects } from './companyEffects'
import { readCurve } from './decision'
import { getMainCompany } from './factory'
import { getRecipe } from './goods'
import { getDemand, getPace } from './growth'
import { getMarket } from './listings'
import { createManagement, getManagementModifiers, runManagement } from './management'
import { getControl } from './ownership'
import { getLineQuality } from './quality'
import { getAskedPrice } from './stakes'

/**
 * Companies that belong to the player's company. They run like all others, and their
 * owner gets what they earn. Who runs them is in `management.ts`.
 */

export function getSubsidiaries({
  companies,
}: Pick<GameState, 'companies'>): { id: CompanyId; company: CompanyState }[] {
  return Object.entries(companies)
    .filter(([id, { ownerId }]) => ownerId !== null && getControl(companies, id) === 'subsidiary')
    .map(([id, company]) => ({ id, company }))
}

// Taking over a company ------------------------------------------------------------------

/** What a company is to another one: it makes one of its inputs, or the same product. */
export type Relation = 'supplier' | 'rival'

export function getRelation(owner: CompanyState, company: CompanyState): Relation | null {
  const makes = new Set(company.lines.map(({ goodId }) => goodId))
  if (owner.lines.some(({ goodId }) => makes.has(goodId))) return 'rival'
  const needs = owner.lines.flatMap(({ goodId }) => getRecipe(goodId))
  return needs.some(({ goodId }) => makes.has(goodId)) ? 'supplier' : null
}

export interface TakeoverOffer {
  id: CompanyId
  company: CompanyState
  relation: Relation
  price: number
  /** How fast its sales grow per year, as a log. */
  growth: number
}

type ReadDemand = ReturnType<typeof getDemand>

/**
 * Null for a company that is not for sale. Only small ones without a stock are. To buy
 * listed ones too, make an offer to everyone who holds shares, and then `delist` it.
 */
export function getTakeoverOffer(
  state: GameState,
  id: CompanyId,
  readDemand: ReadDemand = getDemand(state),
): TakeoverOffer | null {
  const main = getMainCompany(state)
  const company = Object.hasOwn(state.companies, id) ? state.companies[id] : undefined
  if (!main || !company || company.ownerId !== null || getMarket(state).byId.has(id)) return null
  // Nobody can buy all of a company while a part of it belongs to someone else.
  if (state.stakes.some(({ companyId }) => companyId === id)) return null
  const relation = getRelation(main.company, company)
  if (!relation) return null
  const { pace } = getPace(company, readDemand(company, id))
  // What everyone can see. A price that knew more would give away how good the company is.
  const price = getAskedPrice(state, company, pace) * TAKEOVER_PREMIUM
  return price > 0 ? { id, company, relation, price, growth: pace } : null
}

/** The largest ones that the company can pay for, and the next one to save for. */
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
  return offers.slice(Math.max(0, start)).slice(0, TAKEOVER_CHOICES)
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
    if (!getRecipe(line.goodId).some((input) => input.goodId === goodId)) return line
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
  const { capacity } = getCompanyEffects(owner)
  const costs = owner.revenueAnnual * (1 - owner.netMargin) * capacity
  const saving = readCurve(SUPPLY_SAVING, company.leader?.skill ?? 0)
  const { supplyMult } = getManagementModifiers(company)
  return company.lines.flatMap(({ goodId, share }) => {
    const part = owner.lines.reduce((sum, line) => {
      const input = getRecipe(line.goodId).find((entry) => entry.goodId === goodId)
      return sum + line.share * (input?.share ?? 0)
    }, 0)
    if (part <= 0) return []
    // Nothing yet for a factory that is still being built.
    const neededAnnual = part * costs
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
): GroupIncome => ({
  // Without what is unusual about today's prices, so that the stock price can count it.
  profit: getLastingProfit(state, company),
  supply: getSupplies(owner, company)
    .filter(({ goodId }) => buysFrom(owner, goodId, id))
    .reduce((sum, { savedAnnual }) => sum + savedAnnual, 0),
})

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
    if (getControl(state.companies, id) !== 'subsidiary') {
      const { management: _gone, ...free } = before
      if (before.management) changed[id] = free
      continue
    }
    // Only a broken save has a subsidiary without anyone to run it.
    const management =
      before.management ?? createManagement(id, before.leader, state.tick, state.tick)
    const company = runManagement(state, { ...before, management })
    changed[id] = company
    const owner = before.ownerId === null ? undefined : state.companies[before.ownerId]
    if (!owner || before.ownerId === null) continue
    const { profit, supply } = getGroupIncome(state, owner, id, company)
    const sum = incomes.get(before.ownerId) ?? { profit: 0, supply: 0 }
    incomes.set(before.ownerId, { profit: sum.profit + profit, supply: sum.supply + supply })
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
