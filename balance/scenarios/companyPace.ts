import { openGarage } from '../../src/engine/actions'
import { getHelpers } from '../../src/engine/helpers'
import { staysWithin } from '../checks'
import {
  factoryProfit,
  longestWait,
  minutesToHall,
  minutesToLines,
  minutesToListing,
  minutesToSecondPlant,
} from '../measures'
import { fillKeyPosts, growFactory, hireFactoryManager, listCompany, withHabits } from '../players'
import { startGame, unwrap } from '../setups'
import { buyBest, pickCustomers } from '../startupPlayers'
import type { Scenario, Variant } from '../types'

const HOUR = 3_600 / 252
const player = withHabits(
  pickCustomers,
  buyBest,
  growFactory,
  hireFactoryManager(0.03),
  fillKeyPosts(0.006),
  listCompany(0.25),
)

const createVariant = (industryId: string, label: string): Variant => ({
  id: industryId,
  label,
  create: (seed) => {
    const state = startGame(seed)
    const helpers = getHelpers(state)
    return unwrap(openGarage(state, industryId, 'Brightline', helpers[seed % helpers.length]?.id ?? ''))
  },
  player,
})

const variants = [
  createVariant('clothing', 'Clothing'),
  createVariant('car-parts', 'Car parts'),
  createVariant('computers', 'Computers'),
  createVariant('cars', 'Cars'),
]
const ten = minutesToLines(10)
const fifty = minutesToLines(50)

export const companyPace: Scenario = {
  id: 'company-pace',
  question: 'Does the company grow step by step, without walls and without being over in minutes?',
  setup: 'A company from the garage on, whose player always buys what is possible. In real time, from the first minute.',
  years: 57,
  games: 1,
  variants,
  measures: [minutesToHall, minutesToSecondPlant, ten, minutesToListing, fifty, longestWait, factoryProfit],
  checks: variants.flatMap((variant) => [
    staysWithin(variant, minutesToListing, HOUR * 2, HOUR * 5, `${variant.label}: going public is a goal for hours`),
    staysWithin(variant, longestWait, 0, HOUR / 2, `${variant.label}: there is always something new soon`),
  ]),
}
