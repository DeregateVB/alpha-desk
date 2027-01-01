import { playFirmJourney, playPlayersJourney } from './firmJourney'
import { playGearJourney } from './gearJourney'
import { COMPANY_JOURNEYS, playCompanyJourney } from './journey'

/** What `run.js` needs. It runs this file once it is bundled. */
export { formatReport, getOpenVariants } from './report'
export { checkHealth, formatHealth, planHealth } from './health'
export { makeStation, STATION_HOURS, STATION_IDS } from './stations'
export { SCENARIOS } from './scenarios'
export { findScenario, OPT_IN, SCRATCH } from './findScenario'
export { formatTogether, getTogetherId, MOST_TOGETHER } from './together'
export { SWITCH_KEYS } from '../src/engine/switchList'
export { planJobs, runJob } from './simulate'
export { getFinished, planChunks, readCheckpoint } from './checkpoint'
export { CHAPTERS } from './journey'

/** The trading firm, next to the industries of the company. */
const FIRM_JOURNEY = 'firm'
const GEAR_JOURNEY = 'gear'
const PLAYERS_JOURNEY = 'players'
export const JOURNEY_IDS = [FIRM_JOURNEY, PLAYERS_JOURNEY, GEAR_JOURNEY, ...COMPANY_JOURNEYS]
export const playJourney = (job: { id: string; hours: number; off?: readonly string[] }): string => {
  if (job.id === FIRM_JOURNEY) return playFirmJourney(job.hours, job.off)
  if (job.id === PLAYERS_JOURNEY) return playPlayersJourney(job.hours, job.off)
  if (job.id === GEAR_JOURNEY) return playGearJourney(job.hours, job.off)
  return playCompanyJourney(job)
}
export { FINGERPRINT_IDS, takeFingerprint } from './fingerprint'
export { formatRobots, planRobots, runRobot } from './robot'
export { runAudit } from './audit'
export { unpackSave } from '../src/engine/saveText'
