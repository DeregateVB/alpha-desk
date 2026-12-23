import { STARTING_CASH } from '../../src/data/config'
import { foundCompany } from '../../src/engine/actions'
import { createInitialState } from '../../src/engine/state'
import { beats, staysWithin } from '../checks'
import { factoryProfit, returnPerYear, worth } from '../measures'
import {
  buyAndHold,
  buyOwnStock,
  growFactory,
  hireFactoryManager,
  listCompany,
  withHabits,
} from '../players'
import { unwrap, withCash } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const FLOAT_SHARE = 0.25
const RICH_CASH = 5_000_000

const runCompany = withHabits(growFactory, hireFactoryManager(0.03), listCompany(FLOAT_SHARE))

const createVariant = (id: string, label: string, cash: number, invest: Player): Variant => ({
  id,
  label,
  create: (seed) =>
    withCash(unwrap(foundCompany(createInitialState(seed), 'car-parts', 'Brightline')), cash),
  player: withHabits(runCompany, invest),
})

const index = createVariant('index', 'New firm, index fund', STARTING_CASH, buyAndHold('adx'))
const own = createVariant('own', 'New firm, own stock', STARTING_CASH, buyOwnStock)
const richIndex = createVariant('rich-index', 'Rich firm, index fund', RICH_CASH, buyAndHold('adx'))
const richOwn = createVariant('rich-own', 'Rich firm, own stock', RICH_CASH, buyOwnStock)

export const ownStock: Scenario = {
  id: 'own-stock',
  question: 'What does it bring when the trading firm buys shares of the own company?',
  setup: `A company that makes car parts sells ${FLOAT_SHARE * 100}% to investors as soon as it can. The rich firm starts with $${RICH_CASH / 1e6}M.`,
  years: 6,
  games: 8,
  variants: [index, own, richIndex, richOwn],
  measures: [worth, returnPerYear, factoryProfit],
  checks: [
    beats(own, index, worth, 0, 'Believing in the own company pays off'),
    beats(richOwn, richIndex, factoryProfit, 0, 'A firm that buys the stock helps the company'),
    staysWithin(own, returnPerYear, 0, 1, 'The own stock is not free money'),
  ],
}
