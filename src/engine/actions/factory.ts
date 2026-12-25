import {
  FLEET_LIMITS,
  FLOAT_OPTIONS,
  FOUNDER_TALENT,
  LISTING_FEE,
  MARKETING_EFFORTS,
  MAX_COMPANY_NAME_LENGTH,
  NEW_BRAND,
  RESEARCH_EFFORTS,
  STARTING_ORDERS,
  TICKS_PER_DAY,
} from '../../data/config'
import { INDUSTRIES_BY_ID } from '../../data/industries'
import { REGIONS_BY_ID } from '../../data/regions'
import { SITE_TIERS_BY_ID } from '../../data/sites'
import { SITE_UPGRADES_BY_ID } from '../../data/siteUpgrades'
import type { CompanyId, CompanyState, DepartmentId, FactorySite, GameState, GoodId } from '../../types/game'
import { createAccount, getAccount, setAccount } from '../accounts'
import { createBrand, getBrandKind } from '../brand'
import { createCompany, getLastingProfit } from '../company'
import {
  getCrewOptions,
  getExtensionCost,
  getLeastSections,
  getLineBuildDays,
  getPayableSections,
  getUpgradeCost,
  planSections,
} from '../construction'
import { DEPARTMENTS } from '../departments'
import {
  countAllLines,
  createFactory,
  getBranch,
  getBranches,
  getBuiltArea,
  getLineSlots,
  getListingProfit,
  getMainCompany,
  getOpenSections,
  getPermitDays,
  getPlannedArea,
  getRetoolCost,
  getSiteBranch,
  getSiteSlots,
  getSiteTier,
} from '../factory'
import { getMainGood } from '../goods'
import { record } from '../journal'
import { countAffordableLines, getLinesCost } from '../linePrice'
import { getMarket } from '../listings'
import { PLAYER_ID } from '../ownership'
import { createTeam } from '../plants'
import { addSales, createLine, keepProducts } from '../products'
import { HOME_REGION } from '../regions'
import { getBranchLevel, getEntryLevel } from '../research'
import { closeCompany, goPublic } from '../stockMarket'
import { getFloat } from '../supply'
import { isFeatureOn, isOn } from '../switches'
import { createWorkers } from '../workforce'
import type { ActionResult, TradeQuantity } from './shared'
import {
  changeFactory,
  changeMain,
  changeSite,
  fail,
  findSite,
  isValidQuantity,
  NO_COMPANY,
  OFF,
  ok,
  startFactory,
} from './shared'

/** The player's company: sites, lines, budgets and loans. */

/**
 * Starts the player's own company. Its only money is a loan from the bank, so the
 * trading firm neither pays for it nor gets anything out of it.
 */
export function foundCompany(
  state: GameState,
  industryId: string,
  name: string,
  /** What it makes first, in an industry with several products. */
  productId?: GoodId,
): ActionResult {
  if (!(isFeatureOn('ownCompany') && isOn('industry', industryId))) return fail(OFF)
  const industry = INDUSTRIES_BY_ID.get(industryId)
  if (!industry) return fail('Unknown industry.')
  if (getMainCompany(state)) return fail('You already run a company.')
  const cleanName = name.trim().slice(0, MAX_COMPANY_NAME_LENGTH)
  if (!cleanName) return fail('Give your company a name.')

  const branches = getBranches(industry)
  const branch = productId ? branches.find((entry) => entry.goodId === productId) : branches[0]
  if (!branch) return fail('Unknown product.')
  const { goodId, netMargin, line } = branch
  const id = `own-${state.tick}`
  const plain = createCompany(cleanName, {
    productId: goodId,
    revenueAnnual: line.revenueAnnual * STARTING_ORDERS,
    netMargin,
  })
  const level = getEntryLevel(state.goods, goodId, FOUNDER_TALENT)
  const company: CompanyState = {
    ...plain,
    lines: plain.lines.map((product) => ({ ...product, netMargin, quality: level, technology: level })),
    ownerId: PLAYER_ID,
    workers: createWorkers(0),
    brand: createBrand(NEW_BRAND),
    factory: createFactory(industry),
  }
  const next: GameState = {
    ...state,
    companies: { ...state.companies, [id]: company },
    accounts: { ...state.accounts, [id]: createAccount(id, cleanName, industry.foundingLoan) },
  }
  return ok(record(next, { kind: 'founded', subjectId: id, label: cleanName }))
}

/** How much the player's company spends to be known. 1 = the usual amount. */
export function setMarketing(state: GameState, effort: number): ActionResult {
  if (!isFeatureOn('brands')) return fail(OFF)
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!MARKETING_EFFORTS.includes(effort)) return fail('Pick one of the amounts.')
  if (getBrandKind(main.company) !== 'brand') return fail('A supplier is chosen by its goods.')
  return changeMain(state, (company) => ({
    ...company,
    brand: { ...(company.brand ?? createBrand()), effort },
  }))
}

/** Gives up the player's company with everything it has and owes. Another can follow. */
export function closeOwnCompany(state: GameState): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  const closed = closeCompany(state, main.id)
  const accounts = { ...closed.accounts }
  delete accounts[main.id]
  return ok({ ...closed, accounts })
}

/**
 * Lists the player's company and sells a part of it to investors. They pay into the
 * company's own account. It happens once, at the price that its results are worth. If
 * more shares are ever sold later, leave out what scarcity adds to the price, or the
 * trading firm could pay for the factory by bidding it up.
 */
export function listOwnCompany(state: GameState, share: number): ActionResult {
  const main = getMainCompany(state)
  const account = main && getAccount(state, main.id)
  if (!main || !account) return fail(NO_COMPANY)
  if (!FLOAT_OPTIONS.includes(share)) return fail('Pick how much of the company to sell.')
  if (getLastingProfit(state, main.company) < getListingProfit(main.factory)) {
    return fail('Investors want to see more profit first.')
  }
  const listed = goPublic(state, main.id, share)
  if (!listed.ok) return listed
  const cash = account.cash + getListingValue(listed.state, main.id) * (1 - LISTING_FEE)
  return ok(setAccount(listed.state, { ...account, cash }))
}

/** What all shares of a stock that can be traded cost together. */
function getListingValue(state: GameState, id: CompanyId): number {
  const def = getMarket(state).byId.get(id)
  return def ? getFloat(def) * (state.assets[id]?.price ?? 0) : 0
}

/** `productId` is what the site will make. Missing: what the company makes most. */
export function applyForPermit(
  state: GameState,
  tierId: string,
  regionId: string = HOME_REGION.id,
  productId?: GoodId,
): ActionResult {
  const tier = SITE_TIERS_BY_ID.get(tierId)
  const region = REGIONS_BY_ID.get(regionId)
  const main = getMainCompany(state)
  if (!tier || !region) return fail('Unknown site or region.')
  if (!main) return fail(NO_COMPANY)
  const branch = getBranch(main.factory, productId ?? getMainGood(main.company))
  if (productId && branch.goodId !== productId) return fail('Your industry does not make this.')
  return changeFactory(state, tier.permitFee, (factory) => {
    if (getLineSlots(branch, tier) < 1) return `A ${tier.name} is too small for your lines.`
    const site: FactorySite = {
      id: Math.max(0, ...factory.sites.map(({ id }) => id)) + 1,
      tierId,
      regionId,
      productId: branch.goodId,
      status: 'applied',
      permitTick: state.tick + getPermitDays(factory, tier, region) * TICKS_PER_DAY,
      lines: 0,
      building: [],
      usedTo: 0,
      upgrades: [],
      team: createTeam(),
    }
    return { ...factory, sites: [...factory.sites, site] }
  })
}

/**
 * Lets a site make another product of the industry. It is free as long as there are no
 * lines. A product that no site makes any more is given up, with its customers.
 */
export function setSiteProduct(state: GameState, siteId: number, productId: GoodId): ActionResult {
  const main = getMainCompany(state)
  const site = findSite(state, siteId)
  if (!main || !site) return fail('Unknown site.')
  const branch = getBranch(main.factory, productId)
  if (branch.goodId !== productId) return fail('Your industry does not make this.')
  if (getSiteBranch(main.factory, site).goodId === productId) return fail('This site makes that already.')
  const count = countAllLines(site)
  const readyTick = state.tick + getLineBuildDays(main.factory, branch) * TICKS_PER_DAY
  const changed: FactorySite = {
    ...site,
    productId,
    lines: 0,
    building: Array.from({ length: count }, () => readyTick),
  }
  // Before anything stands there, it only has to fit on what comes first.
  const area = getBuiltArea(site) || getPlannedArea(site) || getSiteTier(site).area
  const slots = getSiteSlots(main.factory, changed, area)
  if (slots < Math.max(1, count)) {
    return fail(slots < 1 ? 'This site is too small for that.' : `Only ${slots} of these lines fit here.`)
  }
  const retooled = changeFactory(state, getRetoolCost(site, branch), (factory) =>
    changeSite(factory, changed),
  )
  if (!retooled.ok) return retooled
  return changeMain(retooled.state, (company) => {
    const { factory } = company
    const isMade = (goodId: GoodId) =>
      factory?.sites.some((other) => getSiteBranch(factory, other).goodId === goodId) ?? false
    if (company.lines.some(({ goodId }) => isMade(goodId))) return keepProducts(company, isMade)
    // The only product was given up, so the next one starts with the first orders.
    const orders = branch.line.revenueAnnual * STARTING_ORDERS
    const level = getBranchLevel(state.goods, company, productId)
    const line = createLine(company, productId, branch.netMargin, level)
    return keepProducts(addSales(company, line, orders, orders), isMade)
  })
}

/**
 * Pays for more sections of a site, which are built one after the other. The first order
 * needs at least enough for one line. `max` is as much as is allowed and can be paid.
 * `crews` is one of `getCrewOptions`: more of them are faster and dearer.
 */
export function buildSections(
  state: GameState,
  siteId: number,
  quantity: TradeQuantity,
  crews = 1,
): ActionResult {
  const crew = getCrewOptions().find((option) => option.crews === crews)
  if (!crew) return fail('Nobody offers that many crews.')
  const main = getMainCompany(state)
  const site = findSite(state, siteId)
  if (!main || !site) return fail('Unknown site.')
  if (site.status === 'applied') return fail('The permit has not arrived yet.')
  const open = getOpenSections(site)
  if (open < 1) return fail('The permit does not allow more.')
  const least = getLeastSections(main, site)
  const count =
    quantity === 'max'
      ? Math.max(least, getPayableSections(state, main, site, getAccount(state, main.id)?.cash ?? 0, crew))
      : quantity
  if (!Number.isInteger(count) || count < 1) return fail('Enter a whole number above zero.')
  if (count < least) return fail(`One line needs ${least} sections.`)
  if (count > open) return fail(`The permit only allows ${open} more.`)
  const need = count === least ? 'building' : null
  return startFactory(state, need, getExtensionCost(state, main, site, count, crew), (factory) =>
    changeSite(factory, {
      ...site,
      status: site.status === 'permitted' ? 'building' : site.status,
      area: getBuiltArea(site),
      sections: [...(site.sections ?? []), ...planSections(state, main, site, count, crew)],
    }),
  )
}

/** `max` buys as many lines as fit on the site and can be paid. */
export function buyLines(state: GameState, siteId: number, quantity: TradeQuantity): ActionResult {
  const main = getMainCompany(state)
  const site = findSite(state, siteId)
  if (!main || !site) return fail('Unknown site.')
  if (site.status !== 'open') return fail('This site is not open yet.')
  const branch = getSiteBranch(main.factory, site)
  const room = getSiteSlots(main.factory, site) - countAllLines(site)
  if (room < 1) return fail('This site is full.')
  const cash = getAccount(state, main.id)?.cash ?? 0
  const count = quantity === 'max' ? Math.max(1, countAffordableLines(main.factory, site, cash, room)) : quantity
  if (!Number.isInteger(count) || count < 1) return fail('Enter a whole number above zero.')
  if (count > room) return fail(`This site only has room for ${room} more.`)
  const readyTick = state.tick + getLineBuildDays(main.factory, branch) * TICKS_PER_DAY
  const added = Array.from({ length: count }, () => readyTick)
  return startFactory(state, count === 1 ? 'line' : null, getLinesCost(main.factory, site, count), (factory) =>
    changeSite(factory, { ...site, building: [...site.building, ...added] }),
  )
}

/** Adds an upgrade to an open site, if the lines leave enough space for it. */
export function buySiteUpgrade(state: GameState, siteId: number, upgradeId: string): ActionResult {
  if (!isOn('siteUpgrade', upgradeId)) return fail(OFF)
  const site = findSite(state, siteId)
  const upgrade = SITE_UPGRADES_BY_ID.get(upgradeId)
  const main = getMainCompany(state)
  if (!main || !site || !upgrade) return fail('Unknown site or upgrade.')
  if (site.status !== 'open') return fail('This site is not open yet.')
  if (site.upgrades.includes(upgradeId)) return fail('This site has that already.')
  return changeFactory(state, getUpgradeCost(state, main, site, upgrade), (factory) => {
    const changed = { ...site, upgrades: [...site.upgrades, upgradeId] }
    return countAllLines(site) > getSiteSlots(factory, changed)
      ? 'The lines leave no space for this.'
      : changeSite(factory, changed)
  })
}

/** Gives the space back, but no money. */
export function removeSiteUpgrade(state: GameState, siteId: number, upgradeId: string): ActionResult {
  const site = findSite(state, siteId)
  if (!site?.upgrades.includes(upgradeId)) return fail('This site does not have that.')
  return changeFactory(state, 0, (factory) => {
    const changed = { ...site, upgrades: site.upgrades.filter((id) => id !== upgradeId) }
    return countAllLines(site) > getSiteSlots(factory, changed)
      ? 'There are lines in that space.'
      : changeSite(factory, changed)
  })
}

export function setDepartmentBudget(
  state: GameState,
  departmentId: DepartmentId,
  budgetAnnual: number,
): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!Number.isFinite(budgetAnnual) || budgetAnnual < 0) return fail('Pick a budget of zero or more.')
  const department = main.company.departments[departmentId]
  if (!department) return fail('Nobody leads this department yet.')
  return changeMain(state, (company) => ({
    ...company,
    departments: { ...company.departments, [departmentId]: { ...department, budgetAnnual } },
  }))
}

/** How much a department does whose budget follows the size of the company. 1 = what is usual. */
export function setDepartmentEffort(
  state: GameState,
  departmentId: DepartmentId,
  effort: number,
): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!RESEARCH_EFFORTS.includes(effort)) return fail('Pick one of the efforts.')
  const department = main.company.departments[departmentId]
  if (!department) return fail('Nobody leads this department yet.')
  if (!DEPARTMENTS.find(({ id }) => id === departmentId)?.getUsualBudget) {
    return fail('This department needs no effort.')
  }
  return changeMain(state, (company) => ({
    ...company,
    departments: { ...company.departments, [departmentId]: { ...department, effort } },
  }))
}

/** Pays back as much as `amount`, up to all that is owed. */
export function repayLoan(state: GameState, amount: number): ActionResult {
  const main = getMainCompany(state)
  if (!main) return fail(NO_COMPANY)
  if (!isValidQuantity(amount)) return fail('Enter an amount above zero.')
  const paid = Math.min(amount, main.factory.loan)
  if (paid <= 0) return fail('There is no loan to pay back.')
  return changeFactory(state, paid, (factory) => ({ ...factory, loan: factory.loan - paid }))
}

/** How much of its shipping the company may do with own trucks. The officer buys them. */
export function setFleetLimit(state: GameState, limit: number): ActionResult {
  if (!FLEET_LIMITS.includes(limit)) return fail('Pick one of the shares.')
  return changeFactory(state, 0, (factory) => ({ ...factory, fleet: { ...factory.fleet, limit } }))
}
