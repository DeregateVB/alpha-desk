import { DAYS_PER_YEAR, DESK_HORIZON_DAYS, MEAN_REVERSION_PER_YEAR, REPORT_INTERVAL_DAYS, TICKS_PER_DAY } from '../data/config'
import type { CompanyState, GameState, StockDefinition } from '../types/game'
import { getStockCompany } from './company'
import { getDemand, growCompany } from './growth'
import { getExpectedValue, getNextReport } from './investors'
import { clampPrice } from './market'

/**
 * What a company does to its stock later than the next report. It runs the company ahead with
 * the normal growth rules. Whoever finds out something about a company can ask what follows
 * from it: pictures from above about its customers, and analysts about its people.
 */

/** How much of a change after so many days is in the price once a usual trade is over. */
export const getArrived = (days: number): number =>
  1 - Math.exp((-MEAN_REVERSION_PER_YEAR * Math.max(0, DESK_HORIZON_DAYS - days)) / DAYS_PER_YEAR)

/** All who ask at the same moment share the look at the whole market. */
const demands = new WeakMap<GameState, ReturnType<typeof getDemand>>()
export function readDemand(state: GameState): ReturnType<typeof getDemand> {
  let read = demands.get(state)
  if (!read) demands.set(state, (read = getDemand(state)))
  return read
}

/**
 * How far each report after the next one moves the price in the time that traders look ahead, as
 * a log. `company` and `demand` may be other ones than today, to see what would be then.
 */
export function foresee(
  state: GameState,
  def: StockDefinition,
  reports: number,
  company: CompanyState = getStockCompany(state, def),
  demand: number = readDemand(state)(company, def.id),
): number[] {
  let last = getNextReport(state, def)
  let before = Math.log(clampPrice(def, getExpectedValue(state, def, last)))
  const moves: number[] = []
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
    moves.push((value - before) * getArrived(days - REPORT_INTERVAL_DAYS / 2))
    before = value
  }
  return moves
}
