import {
  COMPANY_ROOM,
  DAYS_PER_YEAR,
  FOUNDING_CROWD,
  FOUNDING_FIXED_COSTS,
  FOUNDING_GAP_PULL,
  FOUNDING_RATE,
  FOUNDING_REVENUE,
  IDEAS_IN_GAP,
  LARGEST_IDEA,
  LISTING_GAP_PATIENCE,
  MAX_SKILL,
  MIN_SKILL,
  LISTING_MIN_REVENUE,
  LISTING_MIN_TRUST,
  LISTING_RATE,
  LISTING_SPARE,
  RARE_IDEAS,
  STARTING_COMPANIES,
  STARTING_COMPANY_SPREAD,
  TICKS_PER_DAY,
  NEW_BRAND,
} from '../data/config'
import { NAME_ENDS, NAME_STARTS } from '../data/companyNames'
import { GOODS } from '../data/goods'
import { STOCKS } from '../data/assets'
import type {
  CompanyId,
  CompanyLeader,
  CompanyState,
  GameModifiers,
  GameState,
  GoodDefinition,
  GoodId,
  OriginDefinition,
} from '../types/game'
import { createCompany } from './company'
import { createBrand } from './brand'
import { getGoodPrice, getSector } from './goods'
import { findLeader } from './growth'
import { getMarket } from './listings'
import { chooseBeginning, splitOff } from './origins'
import { getControl } from './ownership'
import { getEntryLevel } from './research'
import { forkRng, nextUniform } from './rng'
import { goPublic } from './stockMarket'

/**
 * New companies. They start small and without a stock, so nobody sees them, and run
 * on the same model as all others. Most stay small or fail. The best go public.
 */

type World = Pick<GameState, 'companies' | 'goods' | 'listings' | 'tick'>

/** Whatever has a sector can be made by a company. */
const FOUNDABLE_GOODS = GOODS.filter(({ sector }) => sector !== undefined)

/** What companies that make the same good usually keep of their revenue. */
const USUAL_MARGINS: ReadonlyMap<GoodId, number> = new Map(
  FOUNDABLE_GOODS.map(({ id, sector }) => {
    const makers = STOCKS.filter(({ company }) => company.productId === id)
    const peers = makers.length > 0 ? makers : STOCKS.filter((def) => def.sector === sector)
    const sum = peers.reduce((total, { company }) => total + company.netMargin, 0)
    return [id, peers.length > 0 ? sum / peers.length : 0.1]
  }),
)

/** Every industry keeps as many stocks as when the game began. */
const STOCK_ROOM: ReadonlyMap<string, number> = STOCKS.reduce(
  (rooms, { sector }) => rooms.set(sector, (rooms.get(sector) ?? 0) + 1),
  new Map<string, number>(),
)

/** The part of its stocks that each industry has lost: 1 = all of them. Below 0 it has more than usual. */
export function getStockGaps(state: Pick<GameState, 'listings'>): Map<string, number> {
  const listed = new Map<string, number>()
  for (const { sector } of getMarket(state).stocks) listed.set(sector, (listed.get(sector) ?? 0) + 1)
  return new Map(
    [...STOCK_ROOM].map(([sector, room]) => [
      sector,
      1 - (listed.get(sector) ?? 0) / room,
    ]),
  )
}

const getLost = (gaps: ReadonlyMap<string, number>, sector: string | undefined): number =>
  Math.max(0, gaps.get(sector ?? '') ?? 0)

/** Founders go where prices are good, few others are, and stocks have disappeared. */
function pickGood(state: World, roll: number): GoodDefinition | undefined {
  const makers = new Map<GoodId, number>()
  for (const { lines } of Object.values(state.companies)) {
    for (const { goodId } of lines) makers.set(goodId, (makers.get(goodId) ?? 0) + 1)
  }
  const gaps = getStockGaps(state)
  const appeals = FOUNDABLE_GOODS.map(
    ({ id, sector }) =>
      ((1 + FOUNDING_GAP_PULL * getLost(gaps, sector)) * getGoodPrice(state, id) ** 2) /
      (FOUNDING_CROWD + (makers.get(id) ?? 0)),
  )
  let left = roll * appeals.reduce((sum, appeal) => sum + appeal, 0)
  return FOUNDABLE_GOODS.find((_, i) => (left -= appeals[i] ?? 0) < 0)
}

/** Null when every name that was tried is taken. */
export function findCompanyName(state: World, sector: string, rolls: readonly number[]): string | null {
  const taken = new Set(Object.values(state.companies).map(({ name }) => name))
  const ends = NAME_ENDS[sector] ?? NAME_ENDS.other
  for (const roll of rolls) {
    const index = Math.floor(roll * NAME_STARTS.length * ends.length)
    const start = NAME_STARTS[index % NAME_STARTS.length]
    const name = `${start} ${ends[Math.floor(index / NAME_STARTS.length)]}`
    if (!taken.has(name)) return name
  }
  return null
}

function shapeLeader(
  { skill, boldness }: CompanyLeader,
  starts: OriginDefinition['starts'] = {},
): CompanyLeader {
  const limit = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
  return {
    skill: limit(skill + (starts.skill ?? 0), MIN_SKILL, MAX_SKILL),
    boldness: limit(boldness + (starts.boldness ?? 0), 0, 1),
  }
}

/**
 * Founds one company. How far its idea can carry it is decided now, but nobody knows:
 * most ideas serve a small market, and a few a very large one. `growth` is how many
 * times as large as a new one it already is.
 */
export function foundCompany<T extends World>(
  state: T,
  id: CompanyId,
  rngState: number,
  growth = 1,
): { state: T; rngState: number } {
  const roll = (): number => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const good = pickGood(state, roll())
  const name = good?.sector && findCompanyName(state, good.sector, [roll(), roll(), roll()])
  if (!good || !name) return { state, rngState }

  const beginning = chooseBeginning(state, good, roll)
  const { sales = 1, fixedCosts = 1, rarity = 1, talent = 0, brand = 0 } = beginning?.starts ?? {}
  const parentId = beginning?.parentId
  const parent = parentId === undefined ? undefined : state.companies[parentId]
  const split = parent && splitOff(parent)

  const [low, high] = FOUNDING_REVENUE
  const usualRevenue = low + roll() * (high - low)
  const revenueAnnual = split?.salesAnnual ?? growth * sales * usualRevenue
  const usualRarity = RARE_IDEAS - IDEAS_IN_GAP * getLost(getStockGaps(state), good.sector)
  const idea = Math.exp(Math.log(LARGEST_IDEA / low) * roll() ** (usualRarity * rarity))
  const netMargin = (USUAL_MARGINS.get(good.id) ?? 0.1) * (0.8 + 0.4 * roll())
  const [cheap, dear] = FOUNDING_FIXED_COSTS
  const found = findLeader(rngState)
  rngState = found.rngState
  const plain = createCompany(name, { productId: good.id, revenueAnnual, netMargin })
  const entryLevel = getEntryLevel(state.goods, good.id, roll() + talent)
  const level = parent?.lines[0]?.technology ?? entryLevel
  // Of a part that was split off, all costs grew with its sales.
  const burden = fixedCosts * (split ? revenueAnnual : usualRevenue)
  const company: CompanyState = {
    ...plain,
    lines: plain.lines.map((line) => ({ ...line, quality: level, technology: level })),
    demandAnnual: Math.max(revenueAnnual, low * idea),
    fixedCostsAnnual: burden * netMargin * (cheap + roll() * (dear - cheap)),
    leader: shapeLeader(found.leader, beginning?.starts),
    brand: createBrand(NEW_BRAND + brand),
    ...(beginning && { origin: beginning.origin }),
  }
  const companies = { ...state.companies, [id]: company }
  if (split && parentId !== undefined) companies[parentId] = split.parent
  return { state: { ...state, companies }, rngState }
}

/** A new game does not start in an empty world. Has its own random numbers. */
export function foundStartingCompanies<T extends World>(state: T, seed: number): T {
  let next = state
  let rngState = (seed ^ 0x5f3759df) >>> 0
  for (let i = 0; i < STARTING_COMPANIES; i++) {
    const age = nextUniform(rngState)
    const growth = STARTING_COMPANY_SPREAD ** age.value
    const founded = foundCompany(next, `founded-0-${i}`, age.rngState, growth)
    next = founded.state
    rngState = founded.rngState
  }
  return next
}

/** A company that is large, sound and independent, and has no stock yet. */
export function canGoPublic(
  state: GameState,
  id: CompanyId,
  company: CompanyState,
  minRevenue = LISTING_MIN_REVENUE,
): boolean {
  return (
    company.revenueAnnual >= minRevenue &&
    company.trust >= LISTING_MIN_TRUST &&
    company.lossDays === 0 &&
    company.ownerId === null &&
    !getMarket(state).byId.has(id)
  )
}

/**
 * The largest company that could replace a lost stock, from the industry that misses most.
 * If nobody there is ready, the next one gets its turn, and in the end one that is a little
 * fuller than usual. So the number of stocks comes back even if an industry has bad times.
 */
function findNewcomer(state: GameState, gaps: ReadonlyMap<string, number>): CompanyId | undefined {
  const least = getMarket(state).stocks.length < STOCKS.length ? -LISTING_SPARE : 0
  const best = new Map<string, [CompanyId, CompanyState]>()
  for (const [id, company] of Object.entries(state.companies)) {
    const sector = getSector(company) ?? ''
    if ((gaps.get(sector) ?? 0) <= least || (best.get(sector)?.[1].revenueAnnual ?? 0) >= company.revenueAnnual) continue
    const minRevenue = LISTING_MIN_REVENUE * (1 - getLost(gaps, sector)) ** LISTING_GAP_PATIENCE
    if (canGoPublic(state, id, company, minRevenue)) best.set(sector, [id, company])
  }
  const [first] = [...best].sort(([a], [b]) => (gaps.get(b) ?? 0) - (gaps.get(a) ?? 0))
  return first?.[1][0]
}

/**
 * Once per market day: maybe someone founds a company, as long as there is room, and
 * maybe one goes public in place of a stock that is gone.
 */
export function processFoundings(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const day = state.tick / TICKS_PER_DAY
  const fork = forkRng(state.rngState)
  const founding = nextUniform(fork.own)
  const listing = nextUniform(founding.rngState)
  let next: GameState = { ...state, rngState: fork.rngState }

  const others = Object.keys(state.companies).filter(
    (id) => getControl(state.companies, id) === 'other',
  )
  const foundingRate = FOUNDING_RATE * (1 - others.length / COMPANY_ROOM)
  if (founding.value < foundingRate / DAYS_PER_YEAR) {
    // At most one per day, so the day makes the id unique.
    next = foundCompany(next, `founded-${day}`, listing.rngState).state
  }

  const gaps = getStockGaps(next)
  let missing = 0
  for (const [sector, room] of STOCK_ROOM) missing += getLost(gaps, sector) * room
  if (listing.value < (LISTING_RATE * missing) / DAYS_PER_YEAR) {
    const newcomer = findNewcomer(next, gaps)
    const result = newcomer === undefined ? null : goPublic(next, newcomer)
    if (result?.ok) next = result.state
  }
  return next
}
