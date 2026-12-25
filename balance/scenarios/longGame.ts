import { staysWithin } from '../checks'
import { companyCount, emptiestIndustry, largestCompany, priceLevel, saveSize, stockCount, usualStock, worldSales } from '../measures'
import { createGame } from '../setups'
import type { Scenario, Variant } from '../types'

const world: Variant = {
  id: 'world',
  label: 'Nobody plays',
  create: (seed) => createGame(seed, 15_000),
}

/** A market year is about four minutes, so 300 of them are 21 hours of play. */
export const longGame: Scenario = {
  id: 'long-game',
  question: 'Is the world still sound after many hours?',
  setup: 'The world on its own. Only a very long game shows what slowly runs away or dries up, so use --years 1000 now and then.',
  years: 300,
  games: 8,
  variants: [world],
  measures: [worldSales, largestCompany, companyCount, stockCount, emptiestIndustry, usualStock, priceLevel, saveSize],
  checks: [
    staysWithin(world, worldSales, 0.8, 1.5, 'The economy neither dries up nor explodes'),
    staysWithin(world, largestCompany, 2e10, 3e11, 'There are still giants to look up to'),
    staysWithin(world, stockCount, 160, 195, 'Lost stocks get replaced'),
    staysWithin(world, emptiestIndustry, 0.6, 1, 'No industry dies out'),
    staysWithin(world, usualStock, 0.4, 2, 'Newcomers grow as large as those before them'),
    staysWithin(world, saveSize, 0, 1_500, 'Saves stay small'),
  ],
}
