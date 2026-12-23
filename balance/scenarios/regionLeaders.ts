import { hireKeyPerson } from '../../src/engine/actions'
import { getKeyCandidates } from '../../src/engine/candidates'
import { getMainCompany } from '../../src/engine/factory'
import { createTeam } from '../../src/engine/plants'
import { getLeaderSlot, LED_REGIONS } from '../../src/engine/regions'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { factoryProfit, factoryWorth } from '../measures'
import { planKeyTrees } from '../players'
import { createTestFactory, unwrap, withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'

/** Plants in the region, besides the main plant at home. */
const PLANTS = 3
const LARGE = { name: 'Large', lines: 40, tierId: 'hall', managerId: 'manager-raul', budget: 0 }
const SMALL = { name: 'Small', lines: 2, tierId: 'workshop', managerId: 'manager-omar', budget: 0 }
type Size = typeof LARGE

const [region] = LED_REGIONS

function createPlants(seed: number, size: Size): GameState {
  const all = PLANTS + 1
  const state = createTestFactory(seed, { industryId: 'car-parts', ...size, lines: size.lines * all })
  const main = getMainCompany(state)
  const [first] = main?.factory.sites ?? []
  if (!main || !first) return state
  const sites = Array.from({ length: all }, (_, i) => ({
    ...first,
    id: i + 1,
    lines: size.lines,
    ...(i > 0 && { team: createTeam(), regionId: region?.id }),
  }))
  const company = { ...main.company, factory: { ...main.factory, sites } }
  return { ...state, companies: { ...state.companies, [main.id]: company } }
}

const createVariants = (size: Size) => {
  /** `grade` is the place in the list of candidates. */
  const create = (label: string, grade: number | null): Variant => ({
    id: `${size.name}-${label}`.toLowerCase().replaceAll(' ', '-'),
    label: `${size.name}, ${label}`,
    create: (seed) => {
      const state = createPlants(seed, size)
      if (grade === null || !region) return state
      const slot = getLeaderSlot(region)
      const person = getKeyCandidates(state, slot).at(grade)
      return person ? unwrap(hireKeyPerson(state, slot, person.id)) : state
    },
    player: planKeyTrees,
    world: withoutEvents,
  })
  return {
    none: create('no leader', null),
    weak: create('weak leader', 0),
    good: create('good leader', -3),
    best: create('best leader', -1),
  }
}

const large = createVariants(LARGE)
const small = createVariants(SMALL)

export const regionLeaders: Scenario = {
  id: 'region-leaders',
  question: 'Does a good leader make more of a region with large plants, and is the best one too expensive for small ones?',
  setup: `Car parts, a main plant at home and ${PLANTS} plants in the ${region?.name ?? 'region'}, with ${LARGE.lines} or ${SMALL.lines} lines each. Leaders hire by themselves, and everyone learns. No events.`,
  years: 3,
  games: 24,
  variants: [large.none, large.weak, large.good, large.best, small.none, small.weak, small.best],
  measures: [factoryWorth, factoryProfit],
  checks: [
    beats(large.good, large.none, factoryWorth, 0, 'Large plants need a leader'),
    beats(large.best, large.weak, factoryWorth, 0, 'A better leader makes better choices'),
    beats(small.weak, small.best, factoryWorth, 0, 'The best leader is too expensive for small plants'),
  ],
}
