import { INTEL } from '../data/catalystIntel'
import { DAYS_PER_YEAR, DESK_HORIZON_DAYS, GUIDANCE_CUT, MAX_SKILL, MEAN_REVERSION_PER_YEAR } from '../data/config'
import type { AccountId, GameState, StockDefinition } from '../types/game'
import { getDaysToReport, getExpectedValue, getNextReport } from './investors'
import { clampPrice } from './market'
import { getMasteryRank } from './mastery'
import { getScoutSkill } from './scouting'
import { isFeatureOn } from './switches'

/**
 * What the analysts of an account read early: talk about a sale, and what a company is about to
 * expect. It only weighs what the signals say, and never changes a price.
 */

/** From 0 to `INTEL.most`: how sure the best analyst of the account is about this stock. 0 without one. */
export function getIntel(state: GameState, accountId: AccountId): (def: StockDefinition) => number {
  const analysts = isFeatureOn('catalystIntel')
    ? state.staff.filter((member) => member.accountId === accountId && member.role === 'analyst')
    : []
  const read = analysts.map((member) => ({
    base: (getScoutSkill(member) / MAX_SKILL) ** 2 * INTEL.skill + getMasteryRank(member.skills) * INTEL.rank,
    sector: member.assignment.scope === 'sector' ? member.assignment.sector : null,
  }))
  return ({ sector }) =>
    read.reduce((best, one) => Math.max(best, Math.min(INTEL.most, one.base * (one.sector === sector ? INTEL.specialist : 1))), 0)
}

const HORIZON_YEARS = DESK_HORIZON_DAYS / DAYS_PER_YEAR

/**
 * The part of the next report that comes from a new outlook, as a log. It is a part of what the
 * report does, so whoever adds it takes it off there. 0 if the outlook barely moves.
 */
export function getOutlookPart(state: GameState, def: StockDefinition): number {
  const yearsLeft = HORIZON_YEARS - getDaysToReport(state, def) / DAYS_PER_YEAR
  if (yearsLeft <= 0) return 0
  const next = getNextReport(state, def)
  const { guidance = 0, guidanceDelta = 0 } = next
  if (Math.abs(guidanceDelta) < GUIDANCE_CUT) return 0
  const without = clampPrice(def, getExpectedValue(state, def, { ...next, guidance: guidance - guidanceDelta }))
  const move = Math.log(clampPrice(def, getExpectedValue(state, def, next)) / without)
  return move * (1 - Math.exp(-MEAN_REVERSION_PER_YEAR * yearsLeft))
}
