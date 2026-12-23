import {
  COMPANY_ROOM,
  DAYS_PER_YEAR,
  FOUNDING_CROWD,
  FOUNDING_FIXED_COSTS,
  FOUNDING_RATE,
  FOUNDING_REVENUE,
  LARGEST_IDEA,
  LISTING_MIN_REVENUE,
  LISTING_MIN_TRUST,
  LISTING_RATE,
  LISTING_ROOM,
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
  CompanyState,
  GameModifiers,
  GameState,
  GoodDefinition,
  GoodId,
} from '../types/game'
import { createCompany } from './company'
import { createBrand } from './brand'
import { getGoodPrice } from './goods'
import { findLeader } from './growth'
import { getMarket } from './listings'
import { getControl } from './ownership'
import { getEntryLevel } from './research'
import { forkRng, nextUniform } from './rng'
import { goPublic } from './stockMarket'

/**
 * New companies. They start small and without a stock, so nobody sees them, and run
 * on the same model as all others. Most stay small or fail. The best go public.
 */

type World = Pick<GameState, 'companies' | 'goods'>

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

/** Founders go where prices are good and few others are. */
function pickGood(state: World, roll: number): GoodDefinition | undefined {
  const makers = new Map<GoodId, number>()
  for (const { lines } of Object.values(state.companies)) {
    for (const { goodId } of lines) makers.set(goodId, (makers.get(goodId) ?? 0) + 1)
  }
  const appeals = FOUNDABLE_GOODS.map(
    ({ id }) => getGoodPrice(state, id) ** 2 / (FOUNDING_CROWD + (makers.get(id) ?? 0)),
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

  const [low, high] = FOUNDING_REVENUE
  const revenueAnnual = growth * (low + roll() * (high - low))
  const idea = Math.exp(Math.log(LARGEST_IDEA / low) * roll() ** RARE_IDEAS)
  const netMargin = (USUAL_MARGINS.get(good.id) ?? 0.1) * (0.8 + 0.4 * roll())
  const [cheap, dear] = FOUNDING_FIXED_COSTS
  const found = findLeader(rngState)
  rngState = found.rngState
  const plain = createCompany(name, { productId: good.id, revenueAnnual, netMargin })
  const level = getEntryLevel(state.goods, good.id, roll())
  const company: CompanyState = {
    ...plain,
    lines: plain.lines.map((line) => ({ ...line, quality: level, technology: level })),
    demandAnnual: Math.max(revenueAnnual, low * idea),
    fixedCostsAnnual: (revenueAnnual / growth) * netMargin * (cheap + roll() * (dear - cheap)),
    leader: found.leader,
    brand: createBrand(NEW_BRAND),
  }
  return { state: { ...state, companies: { ...state.companies, [id]: company } }, rngState }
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
function canGoPublic(state: GameState, id: CompanyId, company: CompanyState): boolean {
  return (
    company.revenueAnnual >= LISTING_MIN_REVENUE &&
    company.trust >= LISTING_MIN_TRUST &&
    company.lossDays === 0 &&
    company.ownerId === null &&
    !getMarket(state).byId.has(id)
  )
}

/**
 * Once per market day: maybe someone founds a company, and maybe one goes public. The
 * more there are, the less room there is for another one.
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

  const listed = getMarket(state).stocks.length
  if (listing.value < (LISTING_RATE * (1 - listed / LISTING_ROOM)) / DAYS_PER_YEAR) {
    const [best] = Object.entries(next.companies)
      .filter(([id, company]) => canGoPublic(next, id, company))
      .sort(([, a], [, b]) => b.revenueAnnual - a.revenueAnnual)
    const result = best && goPublic(next, best[0])
    if (result?.ok) next = result.state
  }
  return next
}
