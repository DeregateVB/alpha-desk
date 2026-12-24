import {
  DAYS_PER_YEAR,
  MIN_DELIVERY,
  NEW_LINE_ORDERS,
  SECTION_AREA,
  TICKS_PER_DAY,
  WORD_OF_MOUTH,
} from '../data/config'
import type {
  CompanyId,
  CompanyState,
  FactorySite,
  GameModifiers,
  GameState,
  ProductBranch,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { getWordSpeed } from './brand'
import { updateConditions } from './conditions'
import { getResults } from './company'
import { getCompanyEffects } from './companyEffects'
import {
  countLines,
  getBranch,
  getBuiltArea,
  getFactoryCosts,
  getLineCapacity,
  getLinesShare,
  getNearbyReach,
  getRoom,
  getSiteBranch,
  getSiteTier,
  perDay,
} from './factory'
import { endFreightContracts, wearFleet } from './freight'
import { record } from './journal'
import { gainExperience, getFactoryModifiers } from './keyPeople'
import { getPlantName } from './plants'
import { addSales, createLine, findLine, getLineDemand, multiplyDemand } from './products'
import { getBranchLevel } from './research'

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

/**
 * Customers who get what they ordered tell others. So growth needs enough lines and
 * workers first, and it ends by itself when the market is full.
 */
function winCustomers(company: CompanyState): CompanyState {
  if (!company.factory) return company
  const { factory } = company
  const { capacity } = getCompanyEffects(company)
  // Below 1 when something else than the lines holds it back. That hits every product alike.
  const others = capacity / Math.max(capacity, Math.min(1, getLineCapacity(company, factory)))
  const speed =
    WORD_OF_MOUTH * getWordSpeed(company) * getFactoryModifiers(factory).wordOfMouthMult
  if (!(capacity > 0) || speed === 0) return company
  return multiplyDemand(company, (line) => {
    const filled = others * Math.min(1, getLinesShare(company, factory, line))
    const delivery = Math.max(0, (filled - MIN_DELIVERY) / (1 - MIN_DELIVERY))
    const room = getRoom(getLineDemand(company, line), getBranch(factory, line.goodId).marketAnnual)
    return Math.exp((speed * delivery * room) / DAYS_PER_YEAR)
  })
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
  let grown: CompanyState = { ...company, factory: changed }
  for (const [index, site] of sites.entries()) {
    const finished = site.lines - (factory.sites[index]?.lines ?? 0)
    if (finished > 0) grown = addCustomers(state, grown, getSiteBranch(changed, site), finished)
  }
  let next = setCompany(state, id, grown)
  for (const [index, site] of sites.entries()) {
    if (site.status === 'permitted' && factory.sites[index]?.status === 'applied') {
      const label = `Permit granted: ${getSiteTier(site).name}`
      next = record(next, { kind: 'permitGranted', subjectId: id, label })
    }
    const before = factory.sites[index]
    if (before?.sections?.length && site.sections?.length !== before.sections.length) {
      const label = getBuiltLabel(site, before.status === 'building')
      if (label) next = record(next, { kind: 'siteBuilt', subjectId: id, label })
    }
  }
  return next
}

/** Only the first and the last section of an order are worth a line in the journal. */
function getBuiltLabel(site: FactorySite, isFirst: boolean): string | null {
  if (isFirst) return `${getPlantName(site)} has its first building`
  if (site.sections?.length) return null
  return `${getPlantName(site)} now has ${getBuiltArea(site).toLocaleString('en-US')} m²`
}

/** Customers who come with new lines. The first line of a product starts it. */
function addCustomers(
  { goods }: GameState,
  company: CompanyState,
  branch: ProductBranch,
  count: number,
): CompanyState {
  const { goodId, line, netMargin } = branch
  const product = findLine(company, goodId)
  const demandAnnual = product ? getLineDemand(company, product) : 0
  const gained = count * line.revenueAnnual * getNearbyReach(branch, demandAnnual)
  const added = product ?? createLine(company, goodId, netMargin, getBranchLevel(goods, company, goodId))
  return addSales(company, added, gained * NEW_LINE_ORDERS, gained)
}

/** The same object when nothing is due. */
function advanceSite(site: FactorySite, tick: number): FactorySite {
  if (site.status === 'applied') {
    return tick >= site.permitTick ? { ...site, status: 'permitted' } : site
  }
  const isDue = (readyTick: number) => readyTick <= tick
  if (site.sections?.some(isDue)) {
    const sections = site.sections.filter((readyTick) => !isDue(readyTick))
    const added = (site.sections.length - sections.length) * SECTION_AREA
    site = { ...site, status: 'open', area: getBuiltArea(site) + added, sections }
  }
  const finished = site.building.filter(isDue).length
  if (finished === 0) return site
  const building = site.building.filter((readyTick) => !isDue(readyTick))
  return { ...site, lines: site.lines + finished, building }
}

/**
 * A loss that cash cannot cover adds to the loan, so there is always a way on. But the bank
 * waives interest that nobody can pay, or the loan of a company that stands still would grow
 * without end while the player does something else.
 */
function payResult(state: GameState, id: CompanyId): GameState {
  const account = getAccount(state, id)
  const company = state.companies[id]
  if (!account || !company) return state
  const cash = account.cash + perDay(getResults(state, company).profitAnnual)
  if (cash >= 0 || !company.factory) return setAccount(state, { ...account, cash })
  const unpaid = Math.max(0, -cash - perDay(getFactoryCosts(company.factory).interest))
  const factory = { ...company.factory, loan: company.factory.loan + unpaid }
  return setCompany(setAccount(state, { ...account, cash: 0 }), id, { ...company, factory })
}
