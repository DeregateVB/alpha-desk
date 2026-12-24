import { STARTING_CASH } from '../../src/data/config'
import { INDUSTRIES } from '../../src/data/industries'
import { staysWithin } from '../checks'
import { factoryProfit, worth, yearsToListing } from '../measures'
import {
  buyOwnStock,
  fillKeyPosts,
  growFactory,
  hireFactoryManager,
  listCompany,
  withHabits,
} from '../players'
import { createGame, createListingFactory } from '../setups'
import type { Scenario, Variant } from '../types'

const YEARS = 10

const variants = INDUSTRIES.map(({ id, name }): Variant => ({
  id,
  label: name,
  create: (seed) => createListingFactory(seed, id, createGame(seed, STARTING_CASH)),
  player: withHabits(
    growFactory,
    hireFactoryManager(0.03),
    fillKeyPosts(0.006),
    listCompany(0.25),
    buyOwnStock,
  ),
}))

export const industries: Scenario = {
  id: 'industries',
  question: 'Is the own stock a fair investment in every industry?',
  setup:
    'A new firm and a company with enough lines to go public soon. The firm puts all its cash into the stock.',
  years: YEARS,
  games: 8,
  variants,
  measures: [worth, factoryProfit, yearsToListing],
  checks: variants.map((variant) =>
    staysWithin(variant, worth, 0, STARTING_CASH * 6, `${variant.label}: the stock is no money machine`),
  ),
}
