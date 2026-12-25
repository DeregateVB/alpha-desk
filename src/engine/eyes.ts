import { DAYS_PER_YEAR, DESK_HORIZON_DAYS, EYE_GLANCE_LIMIT, EYE_SETTLE_DAYS, EYE_TRUTH, GROWTH_HOPE_YEARS, MEAN_REVERSION_PER_YEAR, REPORT_INTERVAL_DAYS, TICKS_PER_DAY } from '../data/config'
import { EYE_LEVELS, EYE_SOURCES, EYE_SOURCES_BY_ID } from '../data/eyes'
import { GOODS_BY_ID } from '../data/goods'
import type { AssetDefinition, CompanyState, EyeField, EyeLevel, EyeSource, GameState, OwnedEye, StockDefinition } from '../types/game'
import { getStockCompany } from './company'
import { getMainGood } from './goods'
import { getDemand, growCompany } from './growth'
import { getExpectedValue, getNextReport, getReport } from './investors'
import { getMarket } from './listings'
import { clampPrice } from './market'
import { isFeatureOn } from './switches'

/**
 * Pictures from above. The player buys a source and says which industry it looks at. It counts
 * the customers of today, which nobody else sees before they turn into sales and then into a
 * report. The picture is all that it shows: what follows for the stock is worked out with the
 * normal rules of growth, and how well a trader understands that is up to `thinking.ts`.
 */

export const getOwnedEye = ({ eyes }: Pick<GameState, 'eyes'>, sourceId: string): OwnedEye | undefined =>
  Object.hasOwn(eyes, sourceId) ? eyes[sourceId] : undefined

export const getEyeLevel = ({ level }: OwnedEye): EyeLevel => EYE_LEVELS[level - 1] ?? EYE_LEVELS[0]

/** The next step of a source. Null at the top. */
export const getNextEyeLevel = (state: Pick<GameState, 'eyes'>, sourceId: string): EyeLevel | null =>
  EYE_LEVELS[getOwnedEye(state, sourceId)?.level ?? 0] ?? null

/** One picture says nothing. Only next to older ones does it show what has changed. */
export const isSettled = ({ sinceTick }: EyeField, tick: number): boolean =>
  tick - sinceTick >= EYE_SETTLE_DAYS * TICKS_PER_DAY

/** Whether anything of a company can be seen from above. */
export function isVisibleTo({ shows }: EyeSource, company: Pick<CompanyState, 'lines'>): boolean {
  const good = GOODS_BY_ID.get(getMainGood(company) ?? '')
  return good !== undefined && (good.endProduct === true) === (shows === 'endProduct')
}

export const getVisibleStocks = (state: GameState, source: EyeSource, sector: string): StockDefinition[] =>
  getMarket(state).stocks.filter((def) => def.sector === sector && isVisibleTo(source, getStockCompany(state, def)))

/** What it costs per minute to keep looking. */
export const getEyeCosts = (state: GameState, sourceId: string): number => {
  const eye = isFeatureOn('eyes') && EYE_SOURCES_BY_ID.has(sourceId) ? getOwnedEye(state, sourceId) : undefined
  return eye ? eye.fields.length * getEyeLevel(eye).upkeepPerMinute : 0
}

export const getAllEyeCosts = (state: GameState): number =>
  EYE_SOURCES.reduce((sum, { id }) => sum + getEyeCosts(state, id), 0)

// What a picture shows ---------------------------------------------------------------------

/** How much of a change after so many days is in the price once a usual trade is over. */
const getArrived = (days: number): number =>
  1 - Math.exp((-MEAN_REVERSION_PER_YEAR * Math.max(0, DESK_HORIZON_DAYS - days)) / DAYS_PER_YEAR)

/** All who ask at the same moment share the look at the whole market. */
const demands = new WeakMap<GameState, ReturnType<typeof getDemand>>()
function readDemand(state: GameState): ReturnType<typeof getDemand> {
  let read = demands.get(state)
  if (!read) demands.set(state, (read = getDemand(state)))
  return read
}

/** Customers next to what the company sells, as a log. 0.1 = about 10% more want something than get it. */
export function getCrowd(state: GameState, def: StockDefinition): number {
  const company = getStockCompany(state, def)
  const crowd = Math.log(readDemand(state)(company, def.id) / company.revenueAnnual)
  return Number.isFinite(crowd) ? crowd : 0
}

/**
 * What the customers of today do to a stock later than the next report. It runs the company
 * ahead with the normal growth rules, so a team that cannot keep up counts as well.
 */
function getPictureMove(state: GameState, def: StockDefinition, reports: number): number {
  let company = getStockCompany(state, def)
  const demand = readDemand(state)(company, def.id)
  let last = getNextReport(state, def)
  let before = Math.log(clampPrice(def, getExpectedValue(state, def, last)))
  let move = 0
  for (let i = 1; i <= reports; i++) {
    for (let day = 0; day < REPORT_INTERVAL_DAYS; day++) company = growCompany(company, demand)
    const days = i * REPORT_INTERVAL_DAYS
    const then: GameState = {
      ...state,
      tick: state.tick + days * TICKS_PER_DAY,
      companies: { ...state.companies, [def.id]: company },
      reports: { ...state.reports, [def.id]: { ...last, tick: state.tick + (days - REPORT_INTERVAL_DAYS) * TICKS_PER_DAY } },
    }
    last = getNextReport(then, def)
    const value = Math.log(clampPrice(def, getExpectedValue(then, def, last)))
    move += (value - before) * getArrived(days - REPORT_INTERVAL_DAYS / 2)
    before = value
  }
  return EYE_TRUTH * move
}

type ReadStock = (def: StockDefinition) => number
const NOTHING: ReadStock = () => 0

/** Reads only what a source sees now. Everything else is 0, as if nobody had pictures. */
function whereItLooks(state: GameState, sourceId: string, read: (def: StockDefinition, level: EyeLevel) => number): ReadStock {
  const source = EYE_SOURCES_BY_ID.get(sourceId)
  const eye = isFeatureOn('eyes') ? getOwnedEye(state, sourceId) : undefined
  const sectors = new Set(eye?.fields.filter((field) => isSettled(field, state.tick)).map(({ sector }) => sector))
  if (!source || !eye || sectors.size === 0) return NOTHING
  const level = getEyeLevel(eye)
  return (def) => (sectors.has(def.sector) && isVisibleTo(source, getStockCompany(state, def)) ? read(def, level) : 0)
}

/** Which stocks anybody at the desks has pictures of now. */
export function getPictured(state: GameState): (def: AssetDefinition) => boolean {
  const seen = EYE_SOURCES.map(({ id }) => whereItLooks(state, id, () => 1)).filter((read) => read !== NOTHING)
  return (def) => def.kind === 'stock' && seen.some((read) => read(def) > 0)
}

/** What the pictures of a source really mean for a stock. */
export const readPictures = (state: GameState, sourceId: string): ReadStock =>
  whereItLooks(state, sourceId, (def, { reports }) => getPictureMove(state, def, reports))

/**
 * What they seem to mean: so many more customers than in the last report, all of them will be
 * served, it goes on like this, and nobody else expects it. Investors often do already.
 */
export const glanceAtPictures = (state: GameState, sourceId: string): ReadStock =>
  whereItLooks(state, sourceId, (def) => {
    const known = Math.log(getStockCompany(state, def).revenueAnnual / getReport(state, def).revenueAnnual)
    const more = getCrowd(state, def) + (Number.isFinite(known) ? known : 0)
    const seems = more * (1 + (GROWTH_HOPE_YEARS * DAYS_PER_YEAR) / REPORT_INTERVAL_DAYS)
    return Math.min(EYE_GLANCE_LIMIT, Math.max(-EYE_GLANCE_LIMIT, seems)) * getArrived(0)
  })
