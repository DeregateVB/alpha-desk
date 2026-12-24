import { setLeaderSpending } from '../../src/engine/actions'
import { getMainCompany } from '../../src/engine/factory'
import { HOME_REGION } from '../../src/engine/regions'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { factoryLines, factoryProfit, factoryWorth } from '../measures'
import { growFactory } from '../players'
import { createTestFactory, unwrap, withoutEvents } from '../setups'
import type { Player, Scenario, Variant } from '../types'

/** The manager has run plants before, or their experience would leave no room to build. */
const LEVEL = 40

/** A small busy plant with a large permit, and more customers than it can serve. */
function create(seed: number, managerId: string, spending: number): GameState {
  const state = createTestFactory(seed, { industryId: 'car-parts', lines: 8, tierId: 'plant', managerId, budget: 0 })
  const main = getMainCompany(state)
  if (!main) return state
  const sites = main.factory.sites.map((site) => ({
    ...site,
    area: 2_000,
    sections: [],
    team: { ...site.team, manager: site.team.manager && { ...site.team.manager, level: LEVEL } },
  }))
  const company = {
    ...main.company,
    demandAnnual: main.company.demandAnnual * 2,
    factory: { ...main.factory, sites },
  }
  const started = { ...state, companies: { ...state.companies, [main.id]: company } }
  return unwrap(setLeaderSpending(started, HOME_REGION.id, spending))
}

const vary = (id: string, label: string, managerId: string, spending: number, player?: Player): Variant => ({
  id,
  label,
  create: (seed) => create(seed, managerId, spending),
  ...(player && { player }),
  world: withoutEvents,
})

const nobody = vary('nobody', 'Nobody builds', 'manager-greta', 0)
const player = vary('player', 'The player builds', 'manager-greta', 0, growFactory)
const weak = vary('weak', 'Weak manager builds', 'manager-omar', 0.5)
const good = vary('good', 'Good manager builds', 'manager-greta', 0.5)
const oneCrew: Variant = { ...good, id: 'one-crew', label: 'Good manager without a second crew', off: ['feature:extraCrews'] }
const playerOneCrew: Variant = { ...player, id: 'player-one-crew', label: 'The player without a second crew', off: ['feature:extraCrews'] }

export const plantGrowth: Scenario = {
  id: 'plant-growth',
  question: 'Can the player leave building and buying lines to the manager of the main plant?',
  setup: `Car parts, 2,000 m² of an industrial plant and twice the customers that it can serve, with a manager of level ${LEVEL}. The manager may spend half of the cash at once. No events.`,
  years: 6,
  games: 8,
  variants: [nobody, player, playerOneCrew, weak, good, oneCrew],
  measures: [factoryWorth, factoryProfit, factoryLines],
  checks: [
    beats(good, nobody, factoryProfit, 0, 'Building is worth it'),
    beats(player, playerOneCrew, factoryWorth, -1_000_000, 'A second crew is no trap'),
    beats(good, weak, factoryProfit, 0, 'A better manager builds better'),
    beats(good, player, factoryProfit, -1_000_000, 'A good manager is no bad replacement for the player'),
  ],
}
