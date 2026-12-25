import { CLIENT_GAIN_SPREAD, MAX_SKILL, TICKS_PER_DAY, TICKS_PER_YEAR } from '../data/config'
import { CLIENT_GAIN } from '../data/skillCurves'
import type { ClientOffer, ClientTerms, StaffMember } from '../types/game'
import { getClientAccountId } from './accounts'
import { getClientAssignment } from './clients'
import { readCurve } from './curve'
import { getHandledMoney } from './handledMoney'
import { getEffectiveness } from './staffMember'

/** What a trader should make of a client's money. Client managers go by it, and the player sees it too. */

/** What a year of this trader's work should bring, as a share of the money that they invest. */
export const getYearlyGain = (trader: StaffMember): number => readCurve(CLIENT_GAIN, getEffectiveness(trader) * MAX_SKILL)

/** How far a result is usually off, as a share of all the money. */
const getSpread = (years: number, invested: number): number => CLIENT_GAIN_SPREAD * Math.sqrt(Math.max(years, 0.01)) * Math.max(invested, 0.05)

/** How likely a client is happy at the end, if the money gains `expected` in `years`, give or take. */
export const getChance = (terms: ClientTerms, expected: number, years: number, invested: number): number =>
  1 / (1 + Math.exp(((terms.minGain ?? 0) - expected) / (getSpread(years, invested) * 0.55)))

export interface Forecast {
  years: number
  /** Part of the money that they can put to work. */
  invested: number
  expected: number
  /** Two of three results are within this of what is expected. */
  spread: number
}

export function getForecast(offer: ClientOffer, trader: StaffMember, days: number): Forecast {
  const accountId = getClientAccountId(offer.id)
  const onJob: StaffMember = { ...trader, accountId, assignment: getClientAssignment(offer) }
  const years = (days * TICKS_PER_DAY) / TICKS_PER_YEAR
  const invested = Math.min(1, getHandledMoney(onJob, accountId) / offer.money)
  return { years, invested, expected: getYearlyGain(onJob) * years * invested, spread: getSpread(years, invested) }
}
