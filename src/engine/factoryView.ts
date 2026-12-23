import {
  FLEET_LIMITS,
  FLOAT_OPTIONS,
  LOGISTICS_FIRM_DEMAND,
  LOGISTICS_FIRM_FEE,
  MANAGER_HIRE_COST,
  MAX_STAFF_LEVEL,
  SPOT_FREIGHT_PRICE,
  RESEARCH_EFFORTS,
  STOCK_FAME_STRENGTH,
  TRUCK_COST_ANNUAL,
  TRUCK_FUEL,
  TRUCK_LIFE_YEARS,
  TRUCK_PRICE,
  TRUCK_YARD_ANNUAL,
} from '../data/config'
import { GOODS_BY_ID, TRANSPORT_ID } from '../data/goods'
import { INDUSTRIES } from '../data/industries'
import { KEY_CANDIDATES, KEY_POSTS } from '../data/keyPeople'
import { MANAGER_CANDIDATES } from '../data/managers'
import { SITE_TIERS } from '../data/sites'
import { SITE_UPGRADES } from '../data/siteUpgrades'
import { WORKER_TIERS } from '../data/workers'
import type {
  CompanyState,
  DepartmentId,
  FactoryManager,
  FactorySite,
  FactoryState,
  GameState,
  IndustryDefinition,
  KeyPerson,
  KeyPost,
  ProductBranch,
  SiteTier,
  SiteUpgrade,
} from '../types/game'
import { getBrandView, type BrandView } from './brandView'
import { getAccount } from './accounts'
import {
  buySiteUpgrade,
  foundLogisticsFirm,
  listOwnCompany,
  removeSiteUpgrade,
  setSiteProduct,
} from './actions'
import { getLastingProfit, getResults } from './company'
import { getBottleneck, getCompanyEffects, type CompanyEffectSourceId } from './companyEffects'
import { viewProduct, type QualityView } from './companyPage'
import { getMoodReasons, getQuitRate } from './conditions'
import { DEPARTMENTS } from './departments'
import {
  countAllLines,
  countLines,
  daysUntil,
  getBranch,
  getBranches,
  getDutySkill,
  getFactoryCosts,
  getIndustry,
  getLineOutput,
  getRetoolCost,
  getSiteBranch,
  getLeadership,
  getLineSlots,
  getListingProfit,
  getMainCompany,
  getPermitDays,
  getSiteSlots,
  getSiteTier,
  getUpgradeCost,
} from './factory'
import { getFreight } from './freight'
import { getGoodPrice, getMainGood } from './goods'
import { getKeyResetCost, getKeySalary, MANAGER_SLOT } from './keyPeople'
import { getMarket } from './listings'
import { getLineDemand } from './products'
import { getBranchViews, type BranchView } from './productsView'
import { getExtraResearch } from './research'
import { getSkillTreeView, type SkillTreeView } from './selectors'
import { getXpToNextLevel } from './staffMember'
import { getFloat, getHeldShare, getScarcity } from './supply'
import { countWorkers, getPeopleNeeded } from './workforce'

/** Derived values for the player's own company. Only reads. */

export interface FactoryView {
  name: string
  industry: IndustryDefinition
  /** What it makes most. */
  productName: string
  /** Of that product now. 1 = normal. */
  productPrice: number
  /** What its lines make, with how good each product is. */
  products: { name: string; quality: QualityView }[]
  /** Part of the profit that comes from subsidiaries. Null without any. */
  groupIncome: number | null
  brand: BrandView
  cash: number
  loan: number
  /** What a click on repay would pay. */
  repayable: number
  /** What customers would buy in a year, at today's prices. */
  ordersAnnual: number
  revenueAnnual: number
  profitAnnual: number
  /** Share of the orders that the company can fill. */
  delivered: number
  /** What holds it back or comes next, in one sentence. */
  advice: string
  /** Yearly costs besides the products, largest first. */
  costs: { label: string; annual: number }[]
  workers: {
    count: number
    needed: number
    /** What they get done, compared with normal, thanks to whoever leads them. */
    leadership: number
    /** Only tiers that somebody has. */
    tiers: { name: string; count: number }[]
  }
  /** Share of its normal pace that the lines run at, and how much of the orders they could make. */
  pace: number
  lineCount: number
  linesShare: number
  sites: SiteView[]
  conditions: ConditionsView
  freight: FreightView
  permits: PermitView[]
  manager: KeyPersonView | null
  candidates: ManagerView[]
  keyPosts: KeyPostView[]
  departments: DepartmentView[]
  stock: StockView
  /** Everything it could make. Empty when there is only one product. */
  branches: BranchView[]
}

/** The company on the stock market, or what it takes to get there. */
export type StockView = OwnListingView | ListingOffer

export interface OwnListingView {
  isListed: true
  id: string
  ticker: string
  price: number
  marketCap: number
  /** Shares that can be traded, and the part of them in the trading firm. */
  float: number
  floatShare: number
  heldShare: number
  /** What the held shares do to the price and to orders. 0.1 = 10% more. */
  priceGain: number
  ordersGain: number
}

export interface ListingOffer {
  isListed: false
  minProfit: number
  /** Empty while the company does not earn enough. */
  options: { share: number; proceeds: number }[]
}

/** What it is like to work there. */
export interface ConditionsView {
  /** Both from 0 to 1. */
  mood: number
  cleanliness: number
  cleaners: number
  /** Workers who quit per year at today's mood, as a share of all. */
  quitRate: number
  /** What lifts or spoils the mood, the strongest first. Changes from normal. */
  reasons: { label: string; change: number }[]
}

export interface SiteUpgradeView {
  upgrade: SiteUpgrade
  cost: number
  upkeepAnnual: number
  /** Lines that fit less because of it. Below 0: more. */
  lines: number
  isOwned: boolean
  /** Why it cannot be bought or removed now. Null if it can. */
  problem: string | null
}

/** How the goods get to the customers. */
export interface FreightView {
  /** Price of transport today. 1 = normal. */
  price: number
  /** Trucks, as whole numbers. */
  needed: number
  own: number
  booked: number
  spot: number
  /** For all trucks, with and without a contract. */
  costAnnual: number
  fleet: {
    limit: number
    limits: readonly number[]
    truckPrice: number
    lifeYears: number
    yardAnnual: number
  }
  /** What it takes to turn the own trucks into a firm. */
  firm: { fee: number; salesAnnual: number; demand: number; problem: string | null }
  /** Running contracts, the next one to end first. */
  contracts: { trucks: number; rate: number; daysLeft: number }[]
}

export interface SiteView {
  id: number
  name: string
  area: number
  status: FactorySite['status']
  /** Until the permit arrives. */
  daysLeft: number
  cost: number
  canOpen: boolean
  /** What it makes, and the line for it. */
  product: ProductBranch
  /** What it could make instead, in an industry with several products. */
  otherProducts: { product: ProductBranch; cost: number; problem: string | null }[]
  lines: number
  building: number
  /** Until the next line is finished. Null when none is being built. */
  nextLineDays: number | null
  slots: number
  /** Lines that fit and can be paid now. */
  maxBuy: number
  /** Empty until the site is open. */
  upgrades: SiteUpgradeView[]
}

export interface PermitView {
  tier: SiteTier
  days: number
  slots: number
  canApply: boolean
}

export interface ManagerView {
  manager: FactoryManager
  hireCost: number
  status: 'hired' | 'available' | 'tooExpensive'
}

/** Someone who works here, with what they learned. */
export interface KeyPersonView {
  /** The job, for the actions. */
  slot: string
  id: string
  name: string
  skill: number
  level: number
  /** Share of the way to the next level. 1 at the highest. */
  progress: number
  skillTree: SkillTreeView
}

export interface KeyPostView {
  post: KeyPost
  person: KeyPersonView | null
  /** Skill that the work is done with now, by whoever does it. Null if nobody does. */
  skill: number | null
  candidates: ManagerView[]
}

export interface DepartmentView {
  id: DepartmentId
  name: string
  description: string
  budgetAnnual: number
  /** Null for a department that works without a budget. */
  budgetOptions: readonly number[] | null
  /** For a department that follows the size of the company. `annual` is on top of the normal costs. */
  effort: { value: number; options: { value: number; annual: number }[] } | null
}

export interface IndustryView extends IndustryDefinition {
  /** Sells to other companies instead of to people. */
  isSupplier: boolean
  /** What the company can start with. Most industries only make one thing. */
  products: ProductStartView[]
}

export interface ProductStartView extends ProductBranch {
  /** What its costs are spent on, largest first. */
  inputs: { name: string; share: number }[]
}

export const getIndustryViews = (): IndustryView[] =>
  INDUSTRIES.map((industry) => ({
    ...industry,
    isSupplier: !GOODS_BY_ID.get(industry.goodId)?.endProduct,
    products: getBranches(industry).map((branch) => ({
      ...branch,
      inputs: [...(GOODS_BY_ID.get(branch.goodId)?.inputs ?? [])]
        .sort((a, b) => b.share - a.share)
        .map(({ goodId, share }) => ({ name: GOODS_BY_ID.get(goodId)?.name ?? goodId, share })),
    })),
  }))

/** Only departments listed here show a budget. The others need none. */
const BUDGETS: Partial<Record<DepartmentId, readonly number[]>> = {
  training: [0, 10_000, 25_000, 50_000, 100_000, 250_000, 1_000_000],
}

/** Null before the player has founded a company. */
export function getFactoryView(state: GameState): FactoryView | null {
  const main = getMainCompany(state)
  if (!main) return null
  const { id, company, factory } = main
  const cash = getAccount(state, id)?.cash ?? 0
  const industry = getIndustry(factory)
  const mainGood = getMainGood(company) ?? industry.goodId
  const averagePrice = company.lines.reduce(
    (sum, { goodId, share }) => sum + share * getGoodPrice(state, goodId),
    0,
  )
  const costs = getFactoryCosts(factory)
  const freight = getFreight(company, factory, getCompanyEffects(company).capacity)
  return {
    name: company.name,
    industry,
    productName: GOODS_BY_ID.get(mainGood)?.name ?? mainGood,
    productPrice: getGoodPrice(state, mainGood),
    products: company.lines.map((line) => ({
      name: GOODS_BY_ID.get(line.goodId)?.name ?? line.goodId,
      quality: viewProduct(state, line),
    })),
    groupIncome: company.groupIncome
      ? company.groupIncome.profit + company.groupIncome.supply
      : null,
    brand: getBrandView(state, company),
    cash,
    loan: factory.loan,
    repayable: Math.min(factory.loan, Math.max(0, cash)),
    ordersAnnual: company.revenueAnnual * averagePrice,
    ...getResults(state, company),
    delivered: getCompanyEffects(company).capacity,
    advice: getAdvice(company, factory),
    costs: [
      { label: 'Sites', annual: costs.sites },
      { label: 'Upkeep of the lines', annual: costs.lines },
      { label: 'Cleaners', annual: costs.cleaners },
      { label: 'Manager', annual: costs.manager },
      { label: 'Other key people', annual: costs.keyPeople },
      { label: 'Interest', annual: costs.interest },
      { label: 'Shipping contracts', annual: freight.contractsAnnual },
      { label: 'Own trucks', annual: freight.fleetAnnual },
      { label: 'Extra research', annual: getExtraResearch(company) },
      ...DEPARTMENTS.map(({ id: departmentId, name }) => ({
        label: `${name} budget`,
        annual: company.departments[departmentId]?.budgetAnnual ?? 0,
      })),
    ]
      .filter(({ annual }) => annual > 0)
      .sort((a, b) => b.annual - a.annual),
    workers: {
      count: company.workers ? countWorkers(company.workers) : 0,
      needed: Math.ceil(getPeopleNeeded(company)),
      leadership: getLeadership(company),
      tiers: WORKER_TIERS.map(({ id: tierId, name }) => ({
        name,
        count: company.workers?.[tierId] ?? 0,
      })).filter(({ count }) => count > 0),
    },
    pace: factory.pace,
    lineCount: countLines(factory),
    linesShare: company.revenueAnnual > 0 ? getLineOutput(factory) / company.revenueAnnual : 1,
    sites: factory.sites.map((site) => getSiteView(state, factory, site, cash)),
    conditions: {
      mood: factory.mood,
      cleanliness: factory.cleanliness,
      cleaners: factory.cleaners,
      quitRate: getQuitRate(factory),
      reasons: getMoodReasons(company, factory)
        .filter(({ change }) => Math.abs(change) >= 0.005)
        .sort((a, b) => Math.abs(b.change) - Math.abs(a.change)),
    },
    freight: getFreightView(state, company, factory),
    permits: SITE_TIERS.map((tier) => {
      const slots = getLineSlots(getBranch(factory, mainGood), tier)
      const days = getPermitDays(factory, tier)
      return { tier, days, slots, canApply: slots > 0 && cash >= tier.permitFee }
    }),
    manager: factory.manager && getKeyPersonView(factory.manager, MANAGER_SLOT, cash),
    stock: getStockView(state, main, cash),
    branches: getBranchViews(state),
    candidates: MANAGER_CANDIDATES.map((manager) => getManagerView(manager, factory.manager, cash)),
    keyPosts: KEY_POSTS.map((post) => {
      const person = factory.keyPeople[post.id] ?? null
      const [duty] = post.duties
      return {
        post,
        person: person && getKeyPersonView(person, post.id, cash),
        skill: duty ? getDutySkill(factory, duty) : null,
        candidates: (KEY_CANDIDATES[post.id] ?? []).map((candidate) =>
          getManagerView(candidate, person, cash),
        ),
      }
    }),
    departments: DEPARTMENTS.flatMap(({ id: departmentId, name, description, getUsualBudget }) => {
      const department = company.departments[departmentId]
      if (!department) return []
      return {
        id: departmentId,
        name,
        description,
        budgetAnnual: department.budgetAnnual,
        budgetOptions: BUDGETS[departmentId] ?? null,
        effort: getUsualBudget
          ? {
              value: department.effort ?? 1,
              options: RESEARCH_EFFORTS.map((value) => ({
                value,
                annual: (value - 1) * getUsualBudget(company),
              })),
            }
          : null,
      }
    }),
  }
}

function getFirmProblem(state: GameState): string | null {
  const result = foundLogisticsFirm(state)
  return result.ok ? null : result.error
}

function getFreightView(state: GameState, company: CompanyState, factory: FactoryState): FreightView {
  const price = getGoodPrice(state, TRANSPORT_ID)
  const freight = getFreight(company, factory, getCompanyEffects(company).capacity)
  return {
    price,
    needed: Math.ceil(freight.needed),
    own: Math.round(freight.own),
    booked: freight.booked,
    spot: Math.ceil(freight.spot),
    costAnnual:
      freight.contractsAnnual +
      freight.fleetAnnual +
      TRUCK_COST_ANNUAL *
        price *
        (freight.spot * SPOT_FREIGHT_PRICE + Math.min(freight.own, freight.needed) * TRUCK_FUEL),
    fleet: {
      limit: factory.fleet.limit,
      limits: FLEET_LIMITS,
      truckPrice: TRUCK_PRICE,
      lifeYears: TRUCK_LIFE_YEARS,
      yardAnnual: TRUCK_YARD_ANNUAL,
    },
    firm: {
      fee: LOGISTICS_FIRM_FEE,
      salesAnnual: freight.own * TRUCK_COST_ANNUAL,
      demand: LOGISTICS_FIRM_DEMAND,
      problem: getFirmProblem(state),
    },
    contracts: [...factory.freight]
      .sort((a, b) => a.endTick - b.endTick)
      .map(({ trucks, rate, endTick }) => ({ trucks, rate, daysLeft: daysUntil(state, endTick) })),
  }
}

function getKeyPersonView(person: KeyPerson, slot: string, cash: number): KeyPersonView {
  return {
    slot,
    id: person.id,
    name: person.name,
    skill: person.skill,
    level: person.level,
    progress: person.level < MAX_STAFF_LEVEL ? person.xp / getXpToNextLevel(person.level) : 1,
    skillTree: getSkillTreeView(person, cash, (branch) => getKeyResetCost(person, branch)),
  }
}

/** A candidate, or how they are by now if they were hired. */
function getManagerView(
  profile: FactoryManager,
  current: KeyPerson | null,
  cash: number,
): ManagerView {
  const hireCost = profile.salaryAnnual * MANAGER_HIRE_COST
  if (current?.id === profile.id) {
    return { manager: { ...current, salaryAnnual: getKeySalary(current) }, hireCost, status: 'hired' }
  }
  return { manager: profile, hireCost, status: cash >= hireCost ? 'available' : 'tooExpensive' }
}

function getStockView(
  state: GameState,
  { id, company, factory }: NonNullable<ReturnType<typeof getMainCompany>>,
  cash: number,
): StockView {
  const def = getMarket(state).byId.get(id)
  if (def?.kind === 'stock') {
    const price = state.assets[id]?.price ?? def.basePrice
    const heldShare = getHeldShare(state, def)
    return {
      isListed: true,
      id,
      ticker: def.ticker,
      price,
      marketCap: price * def.company.sharesOutstanding,
      float: getFloat(def),
      floatShare: def.floatShare ?? 1,
      heldShare,
      priceGain: getScarcity(state, def) - 1,
      ordersGain: Math.exp(STOCK_FAME_STRENGTH * heldShare) - 1,
    }
  }
  const minProfit = getListingProfit(factory)
  const isReady = getLastingProfit(state, company) >= minProfit
  return {
    isListed: false,
    minProfit,
    options: (isReady ? FLOAT_OPTIONS : []).flatMap((share) => {
      const result = listOwnCompany(state, share)
      if (!result.ok) return []
      return { share, proceeds: (getAccount(result.state, id)?.cash ?? cash) - cash }
    }),
  }
}

function getSiteView(
  state: GameState,
  factory: FactoryState,
  site: FactorySite,
  cash: number,
): SiteView {
  const tier = getSiteTier(site)
  const slots = getSiteSlots(factory, site)
  const product = getSiteBranch(factory, site)
  const { line } = product
  const nextTick = Math.min(...site.building)
  return {
    id: site.id,
    name: tier.name,
    area: tier.area,
    status: site.status,
    daysLeft: daysUntil(state, site.permitTick),
    cost: tier.cost,
    canOpen: site.status === 'permitted' && cash >= tier.cost,
    product,
    otherProducts: getBranches(getIndustry(factory))
      .filter(({ goodId }) => goodId !== product.goodId)
      .map((other) => {
        const result = setSiteProduct(state, site.id, other.goodId)
        return {
          product: other,
          cost: getRetoolCost(site, other),
          problem: result.ok ? null : result.error,
        }
      }),
    lines: site.lines,
    building: site.building.length,
    nextLineDays: site.building.length > 0 ? daysUntil(state, nextTick) : null,
    slots,
    maxBuy:
      site.status === 'open'
        ? Math.max(0, Math.min(slots - countAllLines(site), Math.floor(cash / line.cost)))
        : 0,
    upgrades: site.status === 'open' ? getSiteUpgradeViews(state, factory, site) : [],
  }
}

function getSiteUpgradeViews(
  state: GameState,
  factory: FactoryState,
  site: FactorySite,
): SiteUpgradeView[] {
  const tier = getSiteTier(site)
  return SITE_UPGRADES.map((upgrade) => {
    const isOwned = site.upgrades.includes(upgrade.id)
    const change = isOwned ? removeSiteUpgrade : buySiteUpgrade
    const result = change(state, site.id, upgrade.id)
    const upgrades = site.upgrades.filter((id) => id !== upgrade.id)
    const without = getSiteSlots(factory, { ...site, upgrades })
    return {
      upgrade,
      cost: getUpgradeCost(site, upgrade),
      upkeepAnnual: tier.upkeepAnnual * upgrade.upkeepShare,
      lines: without - getSiteSlots(factory, { ...site, upgrades: [...upgrades, upgrade.id] }),
      isOwned,
      problem: result.ok ? null : result.error,
    }
  })
}

/** From here on, lines wait for customers. */
const SPARE_LINES = 1.15
/** Share of the market from which on the player is told that it is full. */
const FULL_MARKET = 0.8

/** What to do about each thing that can hold a company back. */
const BOTTLENECK_ADVICE: Readonly<Partial<Record<CompanyEffectSourceId, string>>> = {
  workers: 'There are not enough workers to fill all orders. More are hired over time.',
  factory: 'The lines cannot make everything that is ordered. Buy more of them.',
}

function getAdvice(company: CompanyState, factory: FactoryState): string {
  const { sites } = factory
  if (sites.length === 0) return 'Apply for a permit for your first site.'
  if (sites.every(({ status }) => status === 'applied')) {
    return 'The authorities are looking at your application.'
  }
  if (!sites.some(({ status }) => status === 'open')) return 'Your permit is here. Build the site.'
  if (sites.every((site) => countAllLines(site) === 0)) return 'Buy your first production line.'
  if (!factory.manager) return 'Hire a manager. Without one, nobody hires workers.'
  if (countLines(factory) === 0) return 'Your first line is being built.'
  const bottleneck = getBottleneck(company)
  if (bottleneck) return BOTTLENECK_ADVICE[bottleneck] ?? ''
  const isFull = company.lines.every(
    (line) => getLineDemand(company, line) > getBranch(factory, line.goodId).marketAnnual * FULL_MARKET,
  )
  if (isFull) {
    if (getBranches(getIndustry(factory)).length > company.lines.length) {
      return 'Your market is almost full. Another product would bring new customers.'
    }
    return 'Your market is almost full. New lines hardly bring new customers.'
  }
  if (getLineOutput({ ...factory, pace: 1 }) > company.revenueAnnual * SPARE_LINES) {
    return 'The lines could make more than customers order. New ones take a while to win.'
  }
  return 'All orders are filled. More lines would bring more customers.'
}

