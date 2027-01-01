import {
  FLEET_LIMITS,
  FLOAT_OPTIONS,
  LOGISTICS_FIRM_DEMAND,
  LOGISTICS_FIRM_FEE,
  SPOT_FREIGHT_PRICE,
  RESEARCH_EFFORTS,
  STOCK_FAME_STRENGTH,
  TICKS_PER_DAY,
  TRUCK_COST_ANNUAL,
  TRUCK_FUEL,
  TRUCK_LIFE_YEARS,
  TRUCK_PRICE,
  TRUCK_YARD_ANNUAL,
  SECTION_AREA,
} from '../data/config'
import { GOODS_BY_ID, TRANSPORT_ID } from '../data/goods'
import { INDUSTRIES } from '../data/industries'
import { SITE_UPGRADES } from '../data/siteUpgrades'
import { WORKER_TIERS } from '../data/workers'
import type {
  CompanyState,
  DepartmentId,
  FactorySite,
  FactoryState,
  GameState,
  IndustryDefinition,
  ProductBranch,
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
  getFactoryCosts,
  getIndustry,
  getLineOutput,
  getRetoolCost,
  getSiteBranch,
  getLeadership,
  getListingProfit,
  getMainCompany,
  getAreaUpkeep,
  getBuiltArea,
  getOpenSections,
  getSiteSlots,
  getSiteTier,
} from './factory'
import { isFeatureOn, onlyOn } from './switches'
import { canStart } from './startHelp'
import { getFreight } from './freight'
import { getHandledLines } from './handledLines'
import { countAffordableLines, getLinesCost } from './linePrice'
import { viewContributions, type ContributionView } from './influence'
import { getInputNotes } from './commodities'
import { getGoodName, getGoodPrice, getMainGood } from './goods'
import { getMarket } from './listings'
import { getPlantName, hasManager } from './plants'
import { getCompanySeats, getPlantViews, type PlantView, type SeatView } from './plantView'
import { findLine, getLineDemand } from './products'
import { getBranchViews, getBuyers, type BranchView } from './productsView'
import { getExtraResearch } from './research'
import { getBuildingPrice, getMaterialSupplies, getCrewOptions, getExtension, getExtensionCost, getLeastSections, getWorkDays, getUpgradeCost, type Builder, type Extension } from './construction'
import { getRegionViews, type RegionView } from './regionView'
import { getRegion } from './regions'
import { getFloat, getHeldShare, getScarcity } from './supply'
import { countWorkers, getPeopleNeeded } from './workforce'

/** Derived values for the player's own company. Only reads. */

export interface BigOrdersView {
  running: {
    siteId: number
    plantName: string
    customer: string
    managerName: string
    amount: number
    /** How much of it is made. */
    share: number
    daysLeft: number
    /** What it brings if all of it is ready in time, without extra shifts. */
    profit: number
    /** Who runs an extra shift for it now. */
    shiftBy: string | null
  }[]
  /** Newest first. */
  done: {
    key: string
    plantName: string
    customer: string
    managerName: string
    isInTime: boolean
    profit: number
    daysAgo: number
    parts: ContributionView[]
  }[]
}

export interface FactoryView {
  name: string
  industry: IndustryDefinition
  /** What it makes most. */
  productName: string
  /** Of that product now. 1 = normal. */
  productPrice: number
  /** Raw materials that change its costs now, in words. */
  inputNotes: string[]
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
  /** Where plants are and could be, home first. */
  bigOrders: BigOrdersView | null
  construction: ConstructionView
  regions: RegionView[]
  hasManager: boolean
  /** Every plant that is built, with its team. */
  plants: PlantView[]
  /** Jobs that one person does for all plants. */
  companySeats: SeatView[]
  departments: DepartmentView[]
  stock: StockView
  /** Everything it could make. Empty when there is only one product. */
  branches: BranchView[]
}

/** The numbers that are always in view while the player looks at the company. */
export interface CompanyHud {
  name: string
  cash: number
  profitAnnual: number
  loan: number
}

export function getCompanyHud(state: GameState): CompanyHud | null {
  const main = getMainCompany(state)
  if (!main) return null
  return {
    name: main.company.name,
    cash: getAccount(state, main.id)?.cash ?? 0,
    profitAnnual: getResults(state, main.company).profitAnnual,
    loan: main.factory.loan,
  }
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
  siteName: string
  regionName: string
  area: number
  status: FactorySite['status']
  /** Built up to now, in square meters. */
  builtArea: number
  /** Until the permit arrives. */
  daysLeft: number
  /** Sections being built or waiting for the crews. Null when there are none. */
  work: { area: number; nextDays: number; allDays: number } | null
  /** Lines that customers for this product could keep busy, besides all there are and those ordered. */
  linesWanted: number
  /** What the player can order now. Empty once the permit is used up. */
  offers: SectionOffer[]
  /** What it makes, and the line for it. */
  product: ProductBranch
  /** What it could make instead, in an industry with several products. */
  otherProducts: { product: ProductBranch; cost: number; problem: string | null }[]
  lines: number
  building: number
  /** Until the next line is finished. Null when none is being built. */
  nextLineDays: number | null
  slots: number
  /** Lines that it runs well with whoever leads it. Null while that does not matter. */
  handled: number | null
  /** What the next line costs. */
  lineCost: number
  /** Lines that fit and can be paid now. */
  maxBuy: number
  /** Empty until the site is open. */
  upgrades: SiteUpgradeView[]
}

/** An order for more sections, and what it could bring. */
export interface SectionOffer extends Extension {
  count: number
  /** How to build it, the usual way first. `cost` is for that one. */
  ways: CrewWay[]
  /** The price of all lines that would fit. */
  linesCost: number
  /** With all of these lines busy, after all upkeep. */
  profitAnnual: number
}

export interface CrewWay {
  crews: number
  cost: number
  /** Until all of it is finished, after what has been ordered before. */
  days: number
  canPay: boolean
}

/** What building costs today, and why. */
export interface ConstructionView {
  /** Compared with normal prices, as a share. */
  priceChange: number
  materials: { name: string; priceChange: number; isScarce: boolean; isOwn: boolean }[]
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
  onlyOn('industry', INDUSTRIES).map((industry) => ({
    ...industry,
    isSupplier: !GOODS_BY_ID.get(industry.goodId)?.endProduct,
    products: getBranches(industry).map((branch) => ({
      ...branch,
      inputs: [...(GOODS_BY_ID.get(branch.goodId)?.inputs ?? [])]
        .sort((a, b) => b.share - a.share)
        .map(({ goodId, share }) => ({ name: getGoodName(goodId), share })),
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
    productName: getGoodName(mainGood),
    productPrice: getGoodPrice(state, mainGood),
    inputNotes: getInputNotes(state, company),
    products: company.lines.map((line) => ({
      name: getGoodName(line.goodId),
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
      { label: 'Plant managers', annual: costs.managers },
      { label: 'Other key people', annual: costs.keyPeople },
      { label: 'Leaders of regions', annual: costs.leaders },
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
    sites: factory.sites.map((site) => getSiteView(state, { id, company, factory }, site, cash)),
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
    bigOrders: getBigOrdersView(state, factory),
    construction: getConstructionView(state, { id, company, factory }),
    regions: getRegionViews(state, { id, company, factory }, cash),
    hasManager: hasManager(factory),
    plants: getPlantViews(state, factory, cash),
    companySeats: getCompanySeats(state, factory, cash),
    stock: getStockView(state, main, cash),
    branches: getBranchViews(state),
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

/** Null while the feature is off. */
function getBigOrdersView(state: GameState, factory: FactoryState): BigOrdersView | null {
  if (!isFeatureOn('bigOrders')) return null
  const { running, done } = factory.bigOrders
  const nameOf = (siteId: number) => getPlantName({ id: siteId })
  return {
    running: running.map(({ siteId, customer, managerName, amount, made, profitShare, dueTick, hasShift, shiftLeader }) => ({
      siteId,
      plantName: nameOf(siteId),
      customer,
      managerName,
      amount,
      share: made / amount,
      daysLeft: daysUntil(state, dueTick),
      profit: amount * profitShare,
      shiftBy: hasShift ? (shiftLeader?.name ?? null) : null,
    })),
    done: done.map(({ tick, siteId, customer, managerName, isInTime, profit, parts }) => ({
      key: `${tick}-${siteId}`,
      plantName: nameOf(siteId),
      customer,
      managerName,
      isInTime,
      profit,
      daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY),
      parts: viewContributions(parts, managerName),
    })),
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

function getConstructionView(state: GameState, main: Builder): ConstructionView {
  return {
    priceChange: getBuildingPrice(state, main) - 1,
    materials: getMaterialSupplies(state, main).map(({ goodId, price, scarcity, isOwn }) => ({
      name: getGoodName(goodId),
      priceChange: price - 1,
      isScarce: getBuyers(Math.log1p(scarcity)) === 'waiting',
      isOwn,
    })),
  }
}

function getSiteView(
  state: GameState,
  main: Builder,
  site: FactorySite,
  cash: number,
): SiteView {
  const { factory } = main
  const tier = getSiteTier(site)
  const slots = getSiteSlots(factory, site)
  const product = getSiteBranch(factory, site)
  const nextTick = Math.min(...site.building)
  const sections = site.sections ?? []
  return {
    id: site.id,
    name: getPlantName(site),
    siteName: tier.name,
    regionName: getRegion(site).name,
    area: tier.area,
    status: site.status,
    daysLeft: daysUntil(state, site.permitTick),
    builtArea: getBuiltArea(site),
    work:
      sections.length > 0
        ? {
            area: sections.length * SECTION_AREA,
            nextDays: daysUntil(state, Math.min(...sections)),
            allDays: daysUntil(state, Math.max(...sections)),
          }
        : null,
    linesWanted: getLinesWanted(main, product),
    offers: site.status === 'applied' ? [] : getSectionOffers(state, main, site, cash),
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
    handled: isFeatureOn('handledLines') ? getHandledLines(factory, site) : null,
    lineCost: getLinesCost(factory, site, 1),
    maxBuy:
      site.status === 'open'
        ? Math.min(
            slots - countAllLines(site),
            Math.max(
              countAffordableLines(factory, site, cash, slots),
              canStart(factory, 'line', getLinesCost(factory, site, 1), cash) ? 1 : 0,
            ),
          )
        : 0,
    upgrades: site.status === 'open' ? getSiteUpgradeViews(state, main, site) : [],
  }
}

function getLinesWanted({ company, factory }: Builder, { goodId, line }: ProductBranch): number {
  const product = findLine(company, goodId)
  if (!product) return 0
  const lines = factory.sites
    .filter((site) => getSiteBranch(factory, site).goodId === goodId)
    .reduce((sum, site) => sum + countAllLines(site), 0)
  return Math.max(0, Math.floor(getLineDemand(company, product) / line.revenueAnnual) - lines)
}

/** Orders that the player can pick from, besides all that the permit allows. */
const ORDER_SIZES: readonly number[] = [1, 5, 10, 20]

function getSectionOffers(
  state: GameState,
  main: Builder,
  site: FactorySite,
  cash: number,
): SectionOffer[] {
  const { factory } = main
  const open = getOpenSections(site)
  if (open < 1) return []
  const { line, netMargin } = getSiteBranch(factory, site)
  const least = getLeastSections(main, site)
  const waiting = daysUntil(state, Math.max(state.tick, ...(site.sections ?? [])))
  const counts = new Set([least, ...ORDER_SIZES.filter((count) => count > least && count < open), open])
  return [...counts].map((count) => {
    const extension = getExtension(state, main, site, count)
    const { lines, upkeepAnnual } = extension
    return {
      ...extension,
      count,
      ways: getCrewOptions().map((crew) => {
        const cost = getExtensionCost(state, main, site, count, crew)
        const days = waiting + getWorkDays(state, main, site, count, crew)
        return { crews: crew.crews, cost, days, canPay: count === least ? canStart(factory, 'building', cost, cash) : cash >= cost }
      }),
      linesCost: getLinesCost(factory, site, lines),
      profitAnnual: lines * (line.revenueAnnual * netMargin - line.upkeepAnnual) - upkeepAnnual,
    }
  })
}

function getSiteUpgradeViews(
  state: GameState,
  main: Builder,
  site: FactorySite,
): SiteUpgradeView[] {
  const { factory } = main
  const tier = getSiteTier(site)
  return onlyOn('siteUpgrade', SITE_UPGRADES).map((upgrade) => {
    const isOwned = site.upgrades.includes(upgrade.id)
    const change = isOwned ? removeSiteUpgrade : buySiteUpgrade
    const result = change(state, site.id, upgrade.id)
    const upgrades = site.upgrades.filter((id) => id !== upgrade.id)
    const without = getSiteSlots(factory, { ...site, upgrades })
    return {
      upgrade,
      cost: getUpgradeCost(state, main, site, upgrade),
      upkeepAnnual: getAreaUpkeep(tier, getBuiltArea(site)) * upgrade.upkeepShare,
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
  if (!sites.some(({ status }) => status === 'open')) {
    return sites.some(({ status }) => status === 'building')
      ? 'Your site is being built. Look for a manager in the meantime.'
      : 'Your permit is here. Order the first building.'
  }
  if (sites.every((site) => countAllLines(site) === 0)) return 'Buy your first production line.'
  if (!hasManager(factory)) return 'Hire a manager. Without one, nobody hires workers.'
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
  if (
    isFeatureOn('handledLines') &&
    sites.every((site) => site.status !== 'open' || countAllLines(site) + 1 > getHandledLines(factory, site))
  ) {
    return 'Your managers run as many lines as they can well. That grows with their level, or with another plant.'
  }
  return 'All orders are filled. More lines would bring more customers.'
}

