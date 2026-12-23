import { STARTING_CASH } from '../../src/data/config'
import { INDUSTRIES } from '../../src/data/industries'
import { foundCompany } from '../../src/engine/actions'
import { staysWithin } from '../checks'
import { factoryProfit, worth, yearsToListing } from '../measures'
import {
  buyOwnStock,
  fillKeyPosts,
  growFactory,
  hireFactoryManager,
  listCompany,
  planKeyTrees,
  withHabits,
} from '../players'
import { createGame, unwrap } from '../setups'
import type { Scenario, Variant } from '../types'

const YEARS = 10

const variants = INDUSTRIES.map(({ id, name }): Variant => ({
  id,
  label: name,
  create: (seed) => unwrap(foundCompany(createGame(seed, STARTING_CASH), id, 'Brightline')),
  player: withHabits(
    growFactory,
    hireFactoryManager(0.03),
    fillKeyPosts(0.006),
    planKeyTrees,
    listCompany(0.25),
    buyOwnStock,
  ),
}))

export const industries: Scenario = {
  id: 'industries',
  question: 'Is the own stock a fair investment in every industry?',
  setup:
    'A new firm founds a company, takes it public as soon as it can and puts all its cash into the stock.',
  years: YEARS,
  games: 8,
  variants,
  measures: [worth, factoryProfit, yearsToListing],
  checks: variants.map((variant) =>
    staysWithin(variant, worth, 0, STARTING_CASH * 6, `${variant.label}: the stock is no money machine`),
  ),
}
