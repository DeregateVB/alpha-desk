import {
  AGILE_BELOW,
  BOLD_STRENGTH,
  DAYS_PER_YEAR,
  FIRST_LEADER_RATE,
  GROWTH_SPEED,
  LEADER_CHANGE_RATE,
  LEADER_FAILURE_RATE,
  LEADER_SKILL_MEAN,
  LEADER_SKILL_SPREAD,
  LEADER_STRENGTH,
  LOST_CUSTOMERS_RANGE,
  LOST_CUSTOMERS_SIZE,
  LOST_CUSTOMERS_SPEED,
  MAX_GROWTH,
  MAX_SKILL,
  MIN_SKILL,
  ON_SITE_HANDLING,
  OUTSIDE_RIVALS,
  SHRINK_EFFORT,
  SHRINK_SPEED,
  SMALL_AGILITY,
  STOCK_FAME_STRENGTH,
  STRAIN_GAIN,
  STRAIN_RECOVERY,
  STRAIN_TRUST_LOSS,
  TICKS_PER_DAY,
  TRUST_SPEED,
  TRUST_STRENGTH,
} from '../data/config'
import { STOCKS } from '../data/assets'
import { GOODS_BY_ID } from '../data/goods'
import { HANDLED_GROWTH } from '../data/skillCurves'
import type {
  CompanyId,
  CompanyLeader,
  CompanyState,
  FactoryState,
  GameModifiers,
  GameState,
  GoodId,
  ProductLine,
  StrengthId,
} from '../types/game'
import { getCustomerSkill } from './bosses'
import { getBrandStrength } from './brand'
import { readCurve } from './decision'
import { getLineDemand, multiplyDemand, shiftSales } from './products'
import { record } from './journal'
import { getPlantModifiers } from './keyPeople'
import { getMarket } from './listings'
import { getRegime } from './macro'
import { getShortageOrders } from './productMarkets'
import { getVisitHelp } from './groupVisits'
import { getDutySkill, getManagementModifiers } from './management'
import { getControl } from './ownership'
import { averageOverPlants, getPlantLead } from './plants'
import { getQualityStrength } from './quality'
import { forkRng, nextGaussian, nextUniform } from './rng'
import { getHeldShare } from './supply'
import { isFeatureOn, whenOn } from './switches'

/**
 * Why companies grow and shrink. Customers decide what a company could sell, by how
 * strong it is next to its rivals. Its revenue follows, and changing faster than the
 * team can handle causes strain. Strain costs money and customers, so growth that
 * was not healthy takes itself back.
 */

/**
 * What makes customers prefer one product of a company, as a log: 0.1 = about 10% more sales.
 * To let prices win customers, add a source. How much each counts depends on the buyers of
 * the good (`ProductMarket`).
 */
type StrengthSource = (
  company: CompanyState,
  id: CompanyId,
  state: GameState,
  line: ProductLine,
) => number

const AVERAGE_SKILL = (MIN_SKILL + MAX_SKILL) / 2

/** The leader, and the head of sales where somebody has that job. */
export const getLeaderStrength = (company: CompanyState): number => {
  const skill = getCustomerSkill(company)
  return skill === null ? 0 : LEADER_STRENGTH * (skill / AVERAGE_SKILL - 1)
}

/** Bold leaders promise a lot. Whether the team can keep up is another matter. */
const salesStrength: StrengthSource = ({ leader }) =>
  leader ? BOLD_STRENGTH * (2 * leader.boldness - 1) : 0

const trustStrength: StrengthSource = ({ trust }) => TRUST_STRENGTH * (trust - 1)

/**
 * Everyone talks about a stock that is hard to get. This counts the shares that are held
 * and never the price, or orders and price could push each other up without end.
 */
const stockStrength: StrengthSource = (_company, id, state) => {
  const def = getMarket(state).byId.get(id)
  return def ? STOCK_FAME_STRENGTH * getHeldShare(state, def) : 0
}

/** Compared with others who make the same, so industries with several goods stay fair. */
const qualityStrength: StrengthSource = (_company, _id, { goods }, line) =>
  getQualityStrength(goods, line)

const STRENGTH_SOURCES: Readonly<Record<StrengthId, StrengthSource>> = {
  quality: qualityStrength,
  leader: getLeaderStrength,
  sales: salesStrength,
  trust: trustStrength,
  brand: whenOn('brands', getBrandStrength, () => 0),
  stock: stockStrength,
}

const SOURCES = Object.entries(STRENGTH_SOURCES) as [StrengthId, StrengthSource][]

const getStrength: StrengthSource = (company, id, state, line) => {
  const wins = GOODS_BY_ID.get(line.goodId)?.market?.wins
  return SOURCES.reduce(
    (sum, [strength, source]) => sum + (wins?.[strength] ?? 1) * source(company, id, state, line),
    0,
  )
}

/** Who competes: the makers of a good with a market of its own, or else everyone in the sector. */
function getRivalry(goodId: GoodId): string {
  const good = GOODS_BY_ID.get(goodId)
  return good?.market ? goodId : (good?.sector ?? goodId)
}

type ReadLines = (company: CompanyState, id: CompanyId) => number[]

/**
 * What each company could sell of each of its products per year right now. Looks at all
 * companies once, then answers for each. What one wins by being strong, its rivals lose.
 */
export function getProductDemand(state: GameState): ReadLines {
  // Small companies hardly bother the large ones, however many there are.
  const getWeight = ({ revenueAnnual }: CompanyState, { share }: ProductLine) =>
    Math.min(1, (revenueAnnual * share) / AGILE_BELOW)
  const industries = new Map<string, { sum: number; count: number }>()
  for (const [id, company] of Object.entries(state.companies)) {
    for (const line of company.lines) {
      const industry = getRivalry(line.goodId)
      const { sum, count } = industries.get(industry) ?? { sum: 0, count: OUTSIDE_RIVALS }
      const weight = getWeight(company, line)
      industries.set(industry, {
        sum: sum + weight * getStrength(company, id, state, line),
        count: count + weight,
      })
    }
  }
  const { demandMult } = getRegime(state)
  return (company, id) =>
    company.lines.map((line) => {
      const rivals = industries.get(getRivalry(line.goodId))
      const lead = getStrength(company, id, state, line) - (rivals ? rivals.sum / rivals.count : 0)
      const orders = lead + getShortageOrders(state.goods, line.goodId)
      return getLineDemand(company, line) * demandMult * Math.exp(orders)
    })
}

/** What each company could sell per year right now, all products together. */
export function getDemand(state: GameState): (company: CompanyState, id: CompanyId) => number {
  const readLines = getProductDemand(state)
  return (company, id) => readLines(company, id).reduce((sum, demand) => sum + demand, 0)
}

/** What people buy per year in each rivalry: as much as when the game began. */
const USUAL_SALES: ReadonlyMap<string, number> = STOCKS.reduce((sums, { company }) => {
  const rivalry = getRivalry(company.productId)
  return sums.set(rivalry, (sums.get(rivalry) ?? 0) + company.revenueAnnual)
}, new Map<string, number>())

/** What a usual stock sells per year when the game begins. */
const USUAL_STOCK_SALES =
  STOCKS.map(({ company }) => company.revenueAnnual).sort((a, b) => a - b)[Math.floor(STOCKS.length / 2)] ?? 1

/** How eagerly a company goes after customers that nobody serves. 1 = like most. */
function getReach({ revenueAnnual }: CompanyState, isListed: boolean): number {
  if (!isListed) return 1
  const [least, most] = LOST_CUSTOMERS_RANGE
  return Math.min(most, Math.max(least, (USUAL_STOCK_SALES / revenueAnnual) ** LOST_CUSTOMERS_SIZE))
}

/**
 * Customers do not vanish when a company closes or shrinks. While a rivalry sells less than
 * people want to buy, all who are left win some of them, year after year, as a factor per
 * day. Without this the large companies of the start would die out one by one, and the
 * world with them. A shortage already does it for goods with a market of their own, and a
 * factory has its own way to win customers.
 */
function getLostCustomers({
  companies,
  listings,
}: GameState): (id: CompanyId, company: CompanyState) => (line: ProductLine) => number {
  const { byId } = getMarket({ listings })
  const rivalries = new Map<string, { demand: number; reached: number }>()
  for (const [id, company] of Object.entries(companies)) {
    const reach = getReach(company, byId.has(id))
    for (const line of company.lines) {
      const rivalry = getRivalry(line.goodId)
      const { demand, reached } = rivalries.get(rivalry) ?? { demand: 0, reached: 0 }
      const own = getLineDemand(company, line)
      rivalries.set(rivalry, { demand: demand + own, reached: reached + reach * own })
    }
  }
  const speeds = new Map<string, number>()
  for (const [rivalry, { demand, reached }] of rivalries) {
    const missing = (USUAL_SALES.get(rivalry) ?? 0) / demand
    if (missing > 1 && missing < Infinity) {
      // Who wins them depends on the reach, but not how many are won in all.
      const share = demand / reached
      speeds.set(rivalry, (Math.log(missing) * share * LOST_CUSTOMERS_SPEED) / DAYS_PER_YEAR)
    }
  }
  return (id, company) => {
    const reach = getReach(company, byId.has(id))
    return ({ goodId }) =>
      GOODS_BY_ID.get(goodId)?.market
        ? 1
        : Math.exp(reach * (speeds.get(getRivalry(goodId)) ?? 0))
  }
}

/** Small teams change faster. 1 from `AGILE_BELOW` on. */
const getAgility = ({ revenueAnnual }: CompanyState): number =>
  1 + SMALL_AGILITY * Math.max(0, Math.log10(AGILE_BELOW / revenueAnnual))

const getFactoryHandling = (factory: FactoryState): number =>
  averageOverPlants(
    factory,
    (site) =>
      readCurve(HANDLED_GROWTH, getPlantLead(factory, site)?.skill ?? MIN_SKILL) *
      getPlantModifiers(factory, site).growthMult,
  ) ?? readCurve(HANDLED_GROWTH, MIN_SKILL)

/** The growth per year that a company can take. In a factory it depends on who runs each plant. */
export const getHandledGrowth = (company: CompanyState): number =>
  (1 + getVisitHelp(company, 'lendTeam')) *
  (company.factory
    ? getFactoryHandling(company.factory) * ON_SITE_HANDLING
    : readCurve(
        HANDLED_GROWTH,
        getDutySkill(company, 'growth') ?? company.leader?.skill ?? AVERAGE_SKILL,
      ) *
      getAgility(company) *
      getManagementModifiers(company).growthMult)

/** The change per year that the company goes for, as a log, and what it can handle. */
export function getPace(company: CompanyState, demand: number): { pace: number; handled: number } {
  const { leader, revenueAnnual } = company
  const handled = getHandledGrowth(company)
  const gap = Math.log(demand / revenueAnnual)
  if (!Number.isFinite(gap)) return { pace: 0, handled }
  if (gap <= 0) return { pace: gap * SHRINK_SPEED, handled }
  const wanted = Math.min(MAX_GROWTH, gap * GROWTH_SPEED)
  // A careful leader turns orders down, a bold one takes them all.
  const extra = Math.max(0, wanted - handled) * (leader?.boldness ?? 0)
  return { pace: Math.min(wanted, handled) + extra, handled }
}

/** One market day. Scouting looks ahead with it too. */
export function growCompany(company: CompanyState, demand: number): CompanyState {
  const { pace, handled } = getPace(company, demand)
  // Letting people go is easier than finding and teaching them, but not easy.
  const effort = pace > 0 ? pace : -pace * SHRINK_EFFORT
  const excess = Math.max(0, effort - handled)
  const change = STRAIN_GAIN * excess - STRAIN_RECOVERY * company.strain
  const strain = Math.max(0, company.strain + change / DAYS_PER_YEAR)
  // Customers notice trouble late, and forgive it just as late.
  const deserved = Math.exp(-STRAIN_TRUST_LOSS * company.strain)
  const trust = company.trust + ((deserved - company.trust) * TRUST_SPEED) / DAYS_PER_YEAR
  if (pace === 0 && strain === company.strain && trust === company.trust) return company
  return {
    ...company,
    revenueAnnual: company.revenueAnnual * Math.exp(pace / DAYS_PER_YEAR),
    strain,
    trust,
  }
}

/** How likely a leader goes, per year. Boards lose patience with trouble. */
const getLeaderChangeRate = ({ leader, strain, lossDays }: CompanyState): number =>
  leader === null
    ? FIRST_LEADER_RATE
    : LEADER_CHANGE_RATE + LEADER_FAILURE_RATE * (Math.min(1, strain) + lossDays / DAYS_PER_YEAR)

export function findLeader(rngState: number): { rngState: number; leader: CompanyLeader } {
  const talent = nextGaussian(rngState)
  const nerve = nextUniform(talent.rngState)
  const skill = Math.round(LEADER_SKILL_MEAN + LEADER_SKILL_SPREAD * talent.value)
  return {
    rngState: nerve.rngState,
    leader: { skill: Math.min(MAX_SKILL, Math.max(MIN_SKILL, skill)), boldness: nerve.value },
  }
}

/**
 * Once per market day: companies grow or shrink, and boards look for new leaders. The
 * leader of a company that belongs to the player is the player's choice.
 */
export function growCompanies(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const readLines = getProductDemand(state)
  const getWon = getLostCustomers(state)
  const companies: Record<CompanyId, CompanyState> = {}
  const replaced: CompanyId[] = []
  const fork = forkRng(state.rngState)
  let chance = fork.own
  for (const [id, before] of Object.entries(state.companies)) {
    // Each has luck of its own, or the player's company would change that of all behind it.
    const luck = forkRng(chance)
    chance = luck.rngState
    const demands = readLines(before, id)
    const demand = demands.reduce((sum, value) => sum + value, 0)
    let company = shiftSales(growCompany(before, demand), demands, GROWTH_SPEED / DAYS_PER_YEAR)
    if (!company.factory) company = multiplyDemand(company, getWon(id, company))
    // The board of a listed company decides in `bossStage.ts`.
    const hasBoard = company.bosses && isFeatureOn('bosses')
    if (!hasBoard && getControl(state.companies, id) === 'other') {
      const roll = nextUniform(luck.own)
      if (roll.value < getLeaderChangeRate(company) / DAYS_PER_YEAR) {
        if (company.leader) replaced.push(id)
        const { leader } = findLeader(roll.rngState)
        company = { ...company, leader: company.leader ? { ...leader, isLater: true } : leader }
      }
    }
    companies[id] = company
  }
  const { byId } = getMarket(state)
  return replaced
    .filter((id) => byId.has(id))
    .reduce<GameState>(
      (next, id) =>
        record(next, { kind: 'leaderChanged', subjectId: id, label: 'New CEO', targetId: id }),
      { ...state, companies, rngState: fork.rngState },
    )
}
