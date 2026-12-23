import { DAYS_PER_YEAR, TICK_DT, TICKS_PER_DAY } from '../../src/data/config'
import { startAfk } from '../../src/engine/actions'
import { runTick } from '../../src/engine/tick'
import { beats, staysWithin } from '../checks'
import { companyGain, gain } from '../measures'
import { buyGear, hirePeople, planSkills, saveForOffice, withHabits } from '../players'
import { createTestFactory, unwrap, withCash } from '../setups'
import type { Scenario, Variant } from '../types'

const YEARS_BEFORE = 4
const YEARS = 4

const player = withHabits(planSkills, hirePeople(0.25), saveForOffice(0.3), buyGear(0.1))

/** A firm and a factory that have been running for a while. */
function createRunningGame(seed: number) {
  const factory = { industryId: 'car-parts', lines: 4, tierId: 'workshop', managerId: 'manager-omar', budget: 10_000 }
  let state = withCash(createTestFactory(seed, factory), 100_000)
  for (let day = 0; day < YEARS_BEFORE * DAYS_PER_YEAR; day++) {
    state = player(state)
    for (let i = 0; i < TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
  }
  return state
}

/** Nobody spends anything after the start, so that only the income counts. */
const here: Variant = { id: 'here', label: 'Stays here', create: createRunningGame }
const away: Variant = {
  id: 'away',
  label: 'AFK mode',
  create: (seed) => unwrap(startAfk(createRunningGame(seed))),
}

export const afk: Scenario = {
  id: 'afk',
  question: 'Is AFK mode worth it, but less than playing?',
  setup: `The same firm with a factory after ${YEARS_BEFORE} years, for the time of ${YEARS} more years.`,
  years: YEARS,
  games: 16,
  variants: [here, away],
  measures: [gain, companyGain],
  checks: [
    beats(here, away, gain, 0, 'The firm earns more with the player'),
    beats(here, away, companyGain, 0, 'The company earns more with the player'),
    staysWithin(away, gain, 1, Infinity, 'The firm still earns money'),
    staysWithin(away, companyGain, 1, Infinity, 'The company still earns money'),
  ],
}
