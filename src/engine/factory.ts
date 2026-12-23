import {
  CLEANER_WAGE_ANNUAL,
  DAYS_PER_YEAR,
  LISTING_PROFIT_OF_LOAN,
  LOAN_INTEREST_ANNUAL,
  MAX_SKILL,
  MIN_SKILL,
  NORMAL_MOOD,
  PACE_WEAR,
  RETOOL_COST,
  SIDE_JOB_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { INDUSTRIES, INDUSTRIES_BY_ID } from '../data/industries'
import { KEY_POSTS } from '../data/keyPeople'
import { SITE_TIERS, SITE_TIERS_BY_ID } from '../data/sites'
import { LEADERSHIP } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyState,
  FactoryDuty,
  KeyPerson,
  FactorySite,
  FactoryState,
  GameState,
  GoodId,
  IndustryDefinition,
  ProductBranch,
  ProductLine,
  SiteTier,
  SiteUpgrade,
} from '../types/game'
import type { CompanyEffects } from './companyEffects'
import { getDirtOutput, getMoodWork, getSiteUpgrades, getWear } from './conditions'
import { readCurve } from './decision'
import { getFactoryModifiers, getKeySalary } from './keyPeople'
import { getControl } from './ownership'
import { getLineSales } from './products'

/**
 * Facts about sites, production lines and the people who run them. Any company can
 * have a factory. What happens over time is in `factoryStage.ts`.
 */

export const createFactory = ({ id, foundingLoan }: IndustryDefinition): FactoryState => ({
  industryId: id,
  sites: [],
  manager: null,
  keyPeople: {},
  loan: foundingLoan,
  mood: NORMAL_MOOD,
  cleanliness: 1,
  cleaners: 0,
  leaving: 0,
  freight: [],
  fleet: { trucks: 0, limit: 0 },
  pace: 1,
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

/** How many lines fit on an empty site. */
export const getLineSlots = ({ line }: ProductBranch, tier: Pick<SiteTier, 'area'>): number =>
  Math.floor(tier.area / line.area)

/** How many lines fit in total. Upgrades take space, or make some. */
export function getSiteSlots(factory: FactoryState, site: FactorySite): number {
  const tier = getSiteTier(site)
  const taken = getSiteUpgrades(site).reduce((sum, { areaShare }) => sum + areaShare, 0)
  return getLineSlots(getSiteBranch(factory, site), { area: tier.area * (1 - taken) })
}

/** Finished lines and those being built. */
export const countAllLines = ({ lines, building }: FactorySite): number => lines + building.length

export const countLines = ({ sites }: FactoryState): number =>
  sites.reduce((sum, { lines }) => sum + lines, 0)

export const getPermitDays = (factory: FactoryState, tier: SiteTier): number =>
  Math.round(tier.permitDays * getIndustry(factory).permitTimeMult)

/**
 * What the lines can make in a year at the current pace and in today's dirt, at normal
 * prices. Of one product, or of everything.
 */
export const getLineOutput = (factory: FactoryState, goodId?: GoodId): number =>
  factory.sites.reduce((sum, site) => {
    const branch = getSiteBranch(factory, site)
    return goodId === undefined || branch.goodId === goodId
      ? sum + site.lines * branch.line.revenueAnnual
      : sum
  }, 0) *
  factory.pace *
  getDirtOutput(factory) *
  getFactoryModifiers(factory).lineOutputMult

export const getLineUpkeep = (factory: FactoryState): number =>
  factory.sites.reduce(
    (sum, site) => sum + site.lines * getSiteBranch(factory, site).line.upkeepAnnual,
    0,
  ) *
  factory.pace ** PACE_WEAR *
  getWear(factory) *
  getFactoryModifiers(factory).lineUpkeepMult

/** What it takes to let a site make something else. Its lines are rebuilt. */
export const getRetoolCost = (site: FactorySite, { line }: ProductBranch): number =>
  countAllLines(site) * line.cost * RETOOL_COST

export const getUpgradeCost = (site: FactorySite, { costShare }: SiteUpgrade): number =>
  getSiteTier(site).cost * costShare

const getSiteUpkeep = (site: FactorySite): number =>
  getSiteTier(site).upkeepAnnual *
  getSiteUpgrades(site).reduce((sum, { upkeepShare }) => sum + upkeepShare, 1)

/** What a factory costs per year besides its products. */
export function getFactoryCosts(factory: FactoryState) {
  const { siteUpkeepMult, keySalaryMult } = getFactoryModifiers(factory)
  const pay = (people: KeyPerson[]) =>
    people.reduce((sum, person) => sum + getKeySalary(person), 0) * keySalaryMult
  return {
    sites:
      siteUpkeepMult *
      factory.sites.reduce(
        (sum, site) => sum + (site.status === 'open' ? getSiteUpkeep(site) : 0),
        0,
      ),
    lines: getLineUpkeep(factory),
    cleaners: factory.cleaners * CLEANER_WAGE_ANNUAL,
    manager: pay(factory.manager ? [factory.manager] : []),
    keyPeople: pay(Object.values(factory.keyPeople)),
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

/** Who has the job that a duty belongs to. Undefined: nobody, so the manager helps out. */
const getKeyPerson = ({ keyPeople }: FactoryState, duty: FactoryDuty): KeyPerson | undefined => {
  const post = KEY_POSTS.find(({ id, duties }) => duties.includes(duty) && keyPeople[id])
  return post && keyPeople[post.id]
}

/** How well a duty is done. Null if there is nobody at all. */
export function getDutySkill(factory: FactoryState, duty: FactoryDuty): number | null {
  const person = getKeyPerson(factory, duty)
  if (person) return person.skill
  if (!factory.manager) return null
  const skill = factory.manager.skill * SIDE_JOB_SKILL * getFactoryModifiers(factory).sideJobMult
  return Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill))
}

/** How much ordinary workers get done with their boss and in their mood. 1 = normal. */
export function getLeadership({ factory }: CompanyState): number {
  const skill = factory ? getDutySkill(factory, 'leadership') : null
  return (
    (skill === null ? 1 : readCurve(LEADERSHIP, skill)) *
    getFactoryModifiers(factory).workMult *
    (factory ? getMoodWork(factory) : 1)
  )
}

export const daysUntil = (state: Pick<GameState, 'tick'>, tick: number): number =>
  Math.max(0, Math.ceil((tick - state.tick) / TICKS_PER_DAY))

export const perDay = (annual: number): number => annual / DAYS_PER_YEAR

interface MainCompany {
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
