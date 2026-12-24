import { getOverloadWork } from './handledLines'
import {
  CLEANER_WAGE_ANNUAL,
  DAYS_PER_YEAR,
  LAND_UPKEEP,
  LISTING_PROFIT_OF_LOAN,
  LOAN_INTEREST_ANNUAL,
  NEARBY_LINES,
  NORMAL_MOOD,
  PACE_WEAR,
  RETOOL_COST,
  SECTION_AREA,
  TICKS_PER_DAY,
} from '../data/config'
import { INDUSTRIES, INDUSTRIES_BY_ID } from '../data/industries'
import { SITE_TIERS, SITE_TIERS_BY_ID } from '../data/sites'
import { LEADERSHIP } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyState,
  KeyPerson,
  FactorySite,
  FactoryState,
  GameState,
  GoodId,
  IndustryDefinition,
  ProductBranch,
  ProductLine,
  RegionDefinition,
  SiteTier,
} from '../types/game'
import { createBigOrders } from './bigOrders'
import type { CompanyEffects } from './companyEffects'
import { getDirtOutput, getMoodWork, getSiteUpgrades, getWear } from './conditions'
import { readCurve } from './decision'
import { getKeySalary, getPlantModifiers } from './keyPeople'
import { getControl } from './ownership'
import { averageOverPlants, getDutyHolder, getMainSite } from './plants'
import { getLineSales } from './products'
import { createTalents } from './talents'

/**
 * Facts about sites, production lines and what they cost. Any company can have a
 * factory. Who does what in it is in `plants.ts`. What happens over time is in `factoryStage.ts`.
 */

export const createFactory = ({ id, foundingLoan }: IndustryDefinition): FactoryState => ({
  industryId: id,
  sites: [],
  keyPeople: {},
  regions: {},
  loan: foundingLoan,
  mood: NORMAL_MOOD,
  cleanliness: 1,
  cleaners: 0,
  leaving: 0,
  freight: [],
  fleet: { trucks: 0, limit: 0 },
  pace: 1,
  bigOrders: createBigOrders(),
  talents: createTalents(),
})

export const getIndustry = ({ industryId }: FactoryState): IndustryDefinition =>
  INDUSTRIES_BY_ID.get(industryId) ?? INDUSTRIES[0]

/** What an industry can make. Most only make one thing. */
export const getBranches = (
  industry: IndustryDefinition,
): readonly [ProductBranch, ...ProductBranch[]] => industry.branches ?? [industry]

/** The first one for a product that the industry does not make, or not any more. */
export function getBranch(factory: FactoryState, goodId?: GoodId): ProductBranch {
  const branches = getBranches(getIndustry(factory))
  return branches.find((branch) => branch.goodId === goodId) ?? branches[0]
}

/** What the lines of a site make. */
export const getSiteBranch = (factory: FactoryState, { productId }: FactorySite): ProductBranch =>
  getBranch(factory, productId)

/** The yearly profit from which on investors want a part of the company. */
export const getListingProfit = (factory: FactoryState): number =>
  getIndustry(factory).foundingLoan * LISTING_PROFIT_OF_LOAN

export const getSiteTier = ({ tierId }: FactorySite): SiteTier =>
  SITE_TIERS_BY_ID.get(tierId) ?? SITE_TIERS[0]

/** What stands there now, in square meters. */
export const getBuiltArea = (site: FactorySite): number =>
  site.status === 'open' ? (site.area ?? getSiteTier(site).area) : 0

const countOrdered = ({ sections = [] }: FactorySite): number => sections.length

/** What stands there once everything ordered is finished. */
export const getPlannedArea = (site: FactorySite): number =>
  getBuiltArea(site) + countOrdered(site) * SECTION_AREA

/** Sections that the permit still allows. */
export const getOpenSections = (site: FactorySite): number =>
  Math.max(0, Math.floor((getSiteTier(site).area - getPlannedArea(site)) / SECTION_AREA))

/** How many lines fit on an empty site. */
export const getLineSlots = ({ line }: ProductBranch, tier: Pick<SiteTier, 'area'>): number =>
  Math.floor(tier.area / line.area)

/** How many lines fit in total. Upgrades take space, or make some. */
export function getSiteSlots(
  factory: FactoryState,
  site: FactorySite,
  area = getBuiltArea(site),
): number {
  const taken = getSiteUpgrades(site).reduce((sum, { areaShare }) => sum + areaShare, 0)
  return getLineSlots(getSiteBranch(factory, site), { area: area * (1 - taken) })
}

/** Finished lines and those being built. */
export const countAllLines = ({ lines, building }: FactorySite): number => lines + building.length

export const countLines = ({ sites }: FactoryState): number =>
  sites.reduce((sum, { lines }) => sum + lines, 0)

export const getPermitDays = (
  factory: FactoryState,
  tier: SiteTier,
  region: RegionDefinition,
): number =>
  Math.round(tier.permitDays * getIndustry(factory).permitTimeMult * region.permitTimeMult)

/** What the lines of a plant can make in a year at the current pace and in today's dirt, at normal prices. */
export const getSiteOutput = (factory: FactoryState, site: FactorySite): number =>
  site.lines *
  getSiteBranch(factory, site).line.revenueAnnual *
  factory.pace *
  getDirtOutput(factory) *
  getPlantModifiers(factory, site).lineOutputMult

/** The same for all plants that make a product, or for all of them. */
export const getLineOutput = (factory: FactoryState, goodId?: GoodId): number =>
  factory.sites
    .filter((site) => goodId === undefined || getSiteBranch(factory, site).goodId === goodId)
    .reduce((sum, site) => sum + getSiteOutput(factory, site), 0)

/** How much of the market is still open. 0 = everyone buys here already. */
export const getRoom = (demandAnnual: number, marketAnnual: number): number =>
  Math.max(0, 1 - demandAnnual / marketAnnual)

/** How much of what a new line can make goes to customers close by. Fewer are left with each one. */
export function getNearbyReach({ line, marketAnnual }: ProductBranch, demandAnnual: number): number {
  const nearby = NEARBY_LINES * line.revenueAnnual
  return getRoom(demandAnnual, marketAnnual) * (nearby / (nearby + demandAnnual))
}

export const getLineUpkeep = (factory: FactoryState): number =>
  factory.pace ** PACE_WEAR *
  getWear(factory) *
  factory.sites.reduce(
    (sum, site) =>
      sum +
      site.lines *
        getSiteBranch(factory, site).line.upkeepAnnual *
        getPlantModifiers(factory, site).lineUpkeepMult,
    0,
  )

/** What it takes to let a site make something else. Its lines are rebuilt. */
export const getRetoolCost = (site: FactorySite, { line }: ProductBranch): number =>
  countAllLines(site) * line.cost * RETOOL_COST

/** What a site with this much on it costs, without upgrades. The land costs the same from the first day. */
export const getAreaUpkeep = (tier: SiteTier, area: number): number =>
  tier.upkeepAnnual * (LAND_UPKEEP + (1 - LAND_UPKEEP) * (area / tier.area))

const getSiteUpkeep = (site: FactorySite): number =>
  getAreaUpkeep(getSiteTier(site), getBuiltArea(site)) *
  getSiteUpgrades(site).reduce((sum, { upkeepShare }) => sum + upkeepShare, 1)

/** What a factory costs per year besides its products. */
export function getFactoryCosts(factory: FactoryState) {
  const pay = (people: (KeyPerson | null)[], site: FactorySite | undefined) =>
    people.reduce((sum, person) => sum + (person ? getKeySalary(person) : 0), 0) *
    (site ? getPlantModifiers(factory, site).keySalaryMult : 1)
  const { sites } = factory
  return {
    sites: sites
      .filter(({ status }) => status === 'open')
      .reduce(
        (sum, site) => sum + getSiteUpkeep(site) * getPlantModifiers(factory, site).siteUpkeepMult,
        0,
      ),
    lines: getLineUpkeep(factory),
    cleaners: factory.cleaners * CLEANER_WAGE_ANNUAL,
    managers: sites.reduce((sum, site) => sum + pay([site.team.manager], site), 0),
    // Those who serve the whole company work at the main plant.
    keyPeople: sites.reduce(
      (sum, site) => sum + pay(Object.values(site.team.keyPeople), site),
      pay(Object.values(factory.keyPeople), getMainSite(factory)),
    ),
    leaders: Object.values(factory.regions).reduce(
      (sum, { leader }) => sum + (leader ? getKeySalary(leader) : 0),
      0,
    ),
    interest: factory.loan * LOAN_INTEREST_ANNUAL,
  }
}

/** Share of the orders for one product that its lines can fill. Can be above 1. */
export function getLinesShare(company: CompanyState, factory: FactoryState, line: ProductLine): number {
  const sales = getLineSales(company, line)
  return sales > 0 ? getLineOutput(factory, line.goodId) / sales : 1
}

/** Share of all orders that the lines can fill. A line cannot help out with another product. */
export function getLineCapacity(company: CompanyState, factory: FactoryState): number {
  if (company.lines.length === 1) {
    return company.revenueAnnual > 0 ? getLineOutput(factory) / company.revenueAnnual : 1
  }
  return company.lines.reduce(
    (sum, line) => sum + line.share * Math.min(1, getLinesShare(company, factory, line)),
    0,
  )
}

/** The effect source of factories. See `companyEffects.ts`. */
export function getFactoryEffects(company: CompanyState): Partial<CompanyEffects> {
  const { factory } = company
  if (!factory) return {}
  return {
    capacity: getLineCapacity(company, factory),
    overheadAnnual: Object.values(getFactoryCosts(factory)).reduce((sum, cost) => sum + cost, 0),
  }
}

/** How much ordinary workers at a plant get done with whoever leads them there. 1 = normal. */
export function getPlantLeadership(factory: FactoryState, site: FactorySite): number {
  const leader = getDutyHolder(factory, site, 'leadership')
  return (
    (leader ? readCurve(LEADERSHIP, leader.skill) : 1) *
    getOverloadWork(factory, site) *
    getPlantModifiers(factory, site).workMult
  )
}

/** How much ordinary workers get done with their bosses and in their mood. 1 = normal. */
export const getLeadership = ({ factory }: CompanyState): number =>
  factory
    ? (averageOverPlants(factory, (site) => getPlantLeadership(factory, site)) ?? 1) *
      getMoodWork(factory)
    : 1

export const daysUntil = (state: Pick<GameState, 'tick'>, tick: number): number =>
  Math.max(0, Math.ceil((tick - state.tick) / TICKS_PER_DAY))

export const perDay = (annual: number): number => annual / DAYS_PER_YEAR

export interface MainCompany {
  id: CompanyId
  company: CompanyState
  factory: FactoryState
}

/** Many ask for it, some of them once per company, so it is looked for only once. */
const mainCompanies = new WeakMap<GameState['companies'], MainCompany | null>()

/** The company that the player runs in detail, with its factory. Null before it is founded. */
export function getMainCompany({ companies }: Pick<GameState, 'companies'>): MainCompany | null {
  const known = mainCompanies.get(companies)
  if (known !== undefined) return known
  const main = findMainCompany(companies)
  mainCompanies.set(companies, main)
  return main
}

function findMainCompany(companies: GameState['companies']): MainCompany | null {
  for (const [id, company] of Object.entries(companies)) {
    if (company.factory && getControl(companies, id) === 'main') {
      return { id, company, factory: company.factory }
    }
  }
  return null
}
