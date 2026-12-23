import {
  DAYS_PER_YEAR,
  MIN_DELIVERY,
  NEARBY_LINES,
  NEW_LINE_ORDERS,
  TICKS_PER_DAY,
  WORD_OF_MOUTH,
} from '../data/config'
import type {
  CompanyId,
  CompanyState,
  FactorySite,
  GameModifiers,
  GameState,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { getWordSpeed } from './brand'
import { updateConditions } from './conditions'
import { getResults } from './company'
import { getCompanyEffects } from './companyEffects'
import { countLines, getIndustry, getSiteTier, perDay } from './factory'
import { endFreightContracts, wearFleet } from './freight'
import { record } from './journal'
import { gainExperience, getFactoryModifiers } from './keyPeople'

/**
 * Once per market day: customers come, permits arrive, lines get finished, and each
 * company with an account of its own is paid its result of the day. Companies without
 * an account keep their result to themselves, as all others in the background do.
 */
export function runFactories(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  for (const [id, company] of Object.entries(state.companies)) {
    if (company.factory) state = finishWork(state, id, winCustomers(teachPeople(updateConditions(updateFreight(company, state.tick)))))
    if (Object.hasOwn(state.accounts, id)) state = payResult(state, id)
  }
  return state
}

const setCompany = (state: GameState, id: CompanyId, company: CompanyState): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: company },
})

/** Contracts end, and trucks that nobody needs wear out. */
function updateFreight(company: CompanyState, tick: number): CompanyState {
  if (!company.factory) return company
  const factory = endFreightContracts(company.factory, tick)
  if (factory.fleet.trucks <= 0) return { ...company, factory }
  return { ...company, factory: wearFleet(company, factory, getCompanyEffects(company).capacity) }
}

/** People learn by running a factory, so there has to be a line. */
const teachPeople = (company: CompanyState): CompanyState =>
  company.factory && countLines(company.factory) > 0
    ? { ...company, factory: gainExperience(company.factory) }
    : company

/** How much of the market is still open. 0 = everyone buys here already. */
const getRoom = ({ demandAnnual }: CompanyState, marketAnnual: number): number =>
  Math.max(0, 1 - demandAnnual / marketAnnual)

/**
 * Customers who get what they ordered tell others. So growth needs enough lines and
 * workers first, and it ends by itself when the market is full.
 */
function winCustomers(company: CompanyState): CompanyState {
  if (!company.factory) return company
  const { capacity } = getCompanyEffects(company)
  const delivery = Math.max(0, (capacity - MIN_DELIVERY) / (1 - MIN_DELIVERY))
  const { wordOfMouthMult } = getFactoryModifiers(company.factory)
  const growth =
    WORD_OF_MOUTH * getWordSpeed(company) * wordOfMouthMult * delivery * getRoom(company, getIndustry(company.factory).marketAnnual)
  if (growth === 0) return company
  return { ...company, demandAnnual: company.demandAnnual * Math.exp(growth / DAYS_PER_YEAR) }
}

function finishWork(before: GameState, id: CompanyId, company: CompanyState): GameState {
  const state = setCompany(before, id, company)
  const { factory } = company
  if (!factory) return state
  const sites = factory.sites.map((site) => advanceSite(site, state.tick))
  if (sites.every((site, index) => site === factory.sites[index])) return state
  const changed = { ...factory, sites }
  // A new line reaches customers close by. The more a company has of them, the fewer are
  // left, and `growth.ts` decides how many are won.
  const { line, marketAnnual } = getIndustry(factory)
  const nearby = NEARBY_LINES * line.revenueAnnual
  const reach = getRoom(company, marketAnnual) * (nearby / (nearby + company.demandAnnual))
  const gained = (countLines(changed) - countLines(factory)) * line.revenueAnnual * reach
  let next = setCompany(state, id, {
    ...company,
    revenueAnnual: company.revenueAnnual + gained * NEW_LINE_ORDERS,
    demandAnnual: company.demandAnnual + gained,
    factory: changed,
  })
  for (const [index, site] of sites.entries()) {
    if (site.status === 'permitted' && factory.sites[index]?.status === 'applied') {
      const label = `Permit granted: ${getSiteTier(site).name}`
      next = record(next, { kind: 'permitGranted', subjectId: id, label })
    }
  }
  return next
}

/** The same object when nothing is due. */
function advanceSite(site: FactorySite, tick: number): FactorySite {
  if (site.status === 'applied') {
    return tick >= site.permitTick ? { ...site, status: 'permitted' } : site
  }
  const building = site.building.filter((readyTick) => readyTick > tick)
  const finished = site.building.length - building.length
  return finished > 0 ? { ...site, lines: site.lines + finished, building } : site
}

/** A loss that cash cannot cover adds to the loan, so there is always a way on. */
function payResult(state: GameState, id: CompanyId): GameState {
  const account = getAccount(state, id)
  const company = state.companies[id]
  if (!account || !company) return state
  const cash = account.cash + perDay(getResults(state, company).profitAnnual)
  if (cash >= 0 || !company.factory) return setAccount(state, { ...account, cash })
  const factory = { ...company.factory, loan: company.factory.loan - cash }
  return setCompany(setAccount(state, { ...account, cash: 0 }), id, { ...company, factory })
}
