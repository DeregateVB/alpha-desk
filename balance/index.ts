import { playFirmJourney } from './firmJourney'
import { COMPANY_JOURNEYS, playCompanyJourney } from './journey'

/** What `run.js` needs. It runs this file once it is bundled. */
export { formatReport } from './report'
export { SCENARIOS } from './scenarios'
export { SWITCH_KEYS } from '../src/engine/switchList'
export { planJobs, runJob } from './simulate'
export { CHAPTERS } from './journey'

/** The trading firm, next to the industries of the company. */
const FIRM_JOURNEY = 'firm'
export const JOURNEY_IDS = [FIRM_JOURNEY, ...COMPANY_JOURNEYS]
export const playJourney = (job: { id: string; hours: number; off?: readonly string[] }): string =>
  job.id === FIRM_JOURNEY ? playFirmJourney(job.hours, job.off) : playCompanyJourney(job)
export { FINGERPRINT_IDS, takeFingerprint } from './fingerprint'
