import { KEY_CANDIDATES, KEY_POSTS } from '../../src/data/keyPeople'
import {
  foundCompany,
  hireKeyPerson,
  hireManager,
  setDepartmentBudget,
} from '../../src/engine/actions'
import { getMainCompany } from '../../src/engine/factory'
import { createInitialState } from '../../src/engine/state'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { factoryCash, factoryProfit } from '../measures'
import { unwrap, withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'

const LARGE = { name: 'Large', lines: 60, budget: 250_000, managerId: 'manager-raul', tierId: 'plant' }
const SMALL = { name: 'Small', lines: 4, budget: 10_000, managerId: 'manager-omar', tierId: 'workshop' }
type Size = typeof LARGE

/** Enough lines and customers from the first day, so only the people differ. */
function createFactory(seed: number, { lines, budget, managerId, tierId }: Size): GameState {
  let state = unwrap(foundCompany(createInitialState(seed), 'car-parts', 'Brightline'))
  state = unwrap(hireManager(state, managerId))
  state = unwrap(setDepartmentBudget(state, 'training', budget))
  const main = getMainCompany(state)
  if (!main) return state
  const revenueAnnual = lines * 1_400_000
  const site = { id: 1, tierId, status: 'open' as const, permitTick: 0, lines, building: [] }
  const company = {
    ...main.company,
    revenueAnnual,
    demandAnnual: revenueAnnual,
    factory: { ...main.factory, sites: [site] },
  }
  return { ...state, companies: { ...state.companies, [main.id]: company } }
}

const createVariants = (size: Size) => {
  const id = size.name.toLowerCase()
  const alone: Variant = {
    id,
    label: `${size.name}, manager alone`,
    create: (seed) => createFactory(seed, size),
    world: withoutEvents,
  }
  const helped = KEY_POSTS.flatMap((post): Variant[] => {
    const best = KEY_CANDIDATES[post.id]?.at(-1)
    if (!best) return []
    return [
      {
        id: `${id}-${post.id}`,
        label: `${size.name}, best ${post.name.toLowerCase()}`,
        create: (seed) => unwrap(hireKeyPerson(createFactory(seed, size), post.id, best.id)),
        world: withoutEvents,
      },
    ]
  })
  return { alone, helped }
}

const large = createVariants(LARGE)
const small = createVariants(SMALL)

export const keyPeople: Scenario = {
  id: 'key-people',
  question: 'Is each key person worth the wage in a large factory, and too expensive in a small one?',
  setup: `Car parts with a training budget and a manager who fits the size. ${LARGE.lines} or ${SMALL.lines} lines. No events, so only the people differ.`,
  years: 3,
  games: 24,
  variants: [large.alone, ...large.helped, small.alone, ...small.helped],
  measures: [factoryProfit, factoryCash],
  checks: [
    ...large.helped.map((variant) =>
      beats(variant, large.alone, factoryCash, 0, `${variant.label} pays off`),
    ),
    ...small.helped.map((variant) =>
      beats(small.alone, variant, factoryCash, 0, `${variant.label} costs too much`),
    ),
  ],
}
