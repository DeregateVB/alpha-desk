import { KEY_POSTS } from '../../src/data/keyPeople'
import { hireKeyPerson, hireManager } from '../../src/engine/actions'
import { getKeyCandidates } from '../../src/engine/candidates'
import { getMainCompany } from '../../src/engine/factory'
import { MANAGER_SLOT } from '../../src/engine/keyPeople'
import { createTeam } from '../../src/engine/plants'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { factoryProfit, factoryWorth } from '../measures'
import { createTestFactory, unwrap, withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'

const PLANTS = 3
/** `grade` is the place in the list of candidates, for everyone who is hired. */
const LARGE = { name: 'Large', lines: 40, tierId: 'hall', managerId: 'manager-raul', budget: 0, grade: 3, helper: 2 }
const SMALL = { name: 'Small', lines: 2, tierId: 'workshop', managerId: 'manager-omar', budget: 0, grade: 1, helper: 0 }
type Size = typeof LARGE

/** A company with several plants of the same size. Only the first one has a manager. */
function createPlants(seed: number, size: Size): GameState {
  const state = createTestFactory(seed, { industryId: 'car-parts', ...size, lines: size.lines * PLANTS })
  const main = getMainCompany(state)
  const [first] = main?.factory.sites ?? []
  if (!main || !first) return state
  const sites = Array.from({ length: PLANTS }, (_, i) => ({
    ...first,
    id: i + 1,
    lines: size.lines,
    ...(i > 0 && { team: createTeam() }),
  }))
  const company = { ...main.company, factory: { ...main.factory, sites } }
  return { ...state, companies: { ...state.companies, [main.id]: company } }
}

function hireFor(state: GameState, slot: string, grade: number, first: number): GameState {
  for (let siteId = first; siteId <= PLANTS; siteId++) {
    const person = getKeyCandidates(state, slot, siteId)[grade]
    if (!person) continue
    state = unwrap(
      slot === MANAGER_SLOT
        ? hireManager(state, person.id, siteId)
        : hireKeyPerson(state, slot, person.id, siteId),
    )
  }
  return state
}

const PLANT_POSTS = KEY_POSTS.filter(({ scope }) => scope === 'plant')

const createVariants = (size: Size) => {
  const create = (id: string, label: string, hire: (state: GameState) => GameState): Variant => ({
    id: `${size.name}-${id}`.toLowerCase(),
    label: `${size.name}, ${label}`,
    create: (seed) => hire(createPlants(seed, size)),
    world: withoutEvents,
  })
  const withManagers = (state: GameState) => hireFor(state, MANAGER_SLOT, size.grade, 2)
  return {
    away: create('away', 'one manager for all', (state) => state),
    managers: create('managers', 'a manager for each plant', withManagers),
    teams: create('teams', 'a full team for each plant', (state) =>
      PLANT_POSTS.reduce((next, { id }) => hireFor(next, id, size.helper, 1), withManagers(state)),
    ),
  }
}

const large = createVariants(LARGE)
const small = createVariants(SMALL)

export const plantTeams: Scenario = {
  id: 'plant-teams',
  question: 'Is a team for each plant worth the wages in large plants, and too expensive in small ones?',
  setup: `Car parts in ${PLANTS} plants with ${LARGE.lines} or ${SMALL.lines} lines each. No events, so only the people differ.`,
  years: 3,
  games: 24,
  variants: [large.away, large.managers, large.teams, small.away, small.managers, small.teams],
  measures: [factoryWorth, factoryProfit],
  checks: [
    beats(large.managers, large.away, factoryWorth, 0, 'Large plants need their own manager'),
    beats(large.teams, large.managers, factoryWorth, 0, 'Large plants need a full team'),
    beats(small.away, small.managers, factoryWorth, 0, 'Small plants share a manager'),
    beats(small.away, small.teams, factoryWorth, 0, 'Small plants need no full team'),
  ],
}
