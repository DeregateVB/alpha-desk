import { openGarage } from '../../src/engine/actions'
import { getHelpers } from '../../src/engine/helpers'
import { createInitialState } from '../../src/engine/state'
import { beats, staysWithin } from '../checks'
import { factoryProfit, minutesToHall, minutesToWorkshop } from '../measures'
import { fillKeyPosts, growFactory, hireFactoryManager, withHabits } from '../players'
import { unwrap } from '../setups'
import { buyBest, buyCheapest, onlyMove, pickCustomers } from '../startupPlayers'
import type { Player, Scenario, Variant } from '../types'

const createVariant = (id: string, label: string, industryId: string, ...habits: Player[]): Variant => ({
  id,
  label,
  create: (seed) => {
    const state = createInitialState(seed)
    const helpers = getHelpers(state)
    return unwrap(openGarage(state, industryId, 'Brightline', helpers[seed % helpers.length]?.id ?? ''))
  },
  // The same player goes on in the factory.
  player: withHabits(...habits, growFactory, hireFactoryManager(0.03), fillKeyPosts(0.006)),
})

const good = createVariant('good', 'Clothing, buys what pays off soonest', 'clothing', pickCustomers, buyBest)
const cheap = createVariant('cheap', 'Clothing, buys the cheapest thing', 'clothing', pickCustomers, buyCheapest)
const cars = createVariant('cars', 'Cars, buys what pays off soonest', 'cars', pickCustomers, buyBest)
const passive = createVariant('passive', 'Clothing, only ever moves', 'clothing', onlyMove)

const HOUR = 3_600 / 252

export const garage: Scenario = {
  id: 'garage',
  question: 'Does the way from a garage to the first hall take about an hour, and does thinking pay off?',
  setup: 'A new company in a garage. After the first hall, the player builds the factory as in the scenario `factory`.',
  years: 20,
  games: 3,
  variants: [good, cheap, cars, passive],
  measures: [minutesToWorkshop, minutesToHall, factoryProfit],
  checks: [
    staysWithin(good, minutesToWorkshop, HOUR / 5, HOUR / 2, 'The garage is a start and no home for ever'),
    staysWithin(good, minutesToHall, HOUR / 2, HOUR * 1.2, 'The first hall takes about an hour'),
    staysWithin(cars, minutesToHall, HOUR / 2, HOUR * 1.4, 'A maker of cars gets there too'),
    beats(cheap, good, minutesToHall, 0, 'Buying without a thought takes longer'),
    staysWithin(good, factoryProfit, 0, Infinity, 'The factory after it earns a profit'),
  ],
}
