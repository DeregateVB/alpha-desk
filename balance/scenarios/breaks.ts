import { DEFAULT_BREAK_AT } from '../../src/data/config'
import { beats } from '../checks'
import { burnoutsPerYear, returnPerYear, worth } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

/** A small and a full team, because people in a small one tire more slowly. */
const TEAMS = [4, 10]
const SKILL = 40
const CASH_PER_PERSON = 20_000

const createVariant = (size: number, breakAt: number): Variant => ({
  id: `${size}-${breakAt * 100}`,
  label: `${size} traders, break at ${breakAt * 100}%`,
  create: (seed) =>
    withStaff(
      createGame(seed, size * CASH_PER_PERSON),
      ...Array.from({ length: size }, (_, i) => ({
        ...createTestPerson('trader', SKILL),
        id: `breaks-${i}`,
        mandate: { budgetShare: 1, breakAt },
      })),
    ),
})

const OTHER_LEVELS = [0.3, 0.7]
const teams = TEAMS.map((size) => ({
  size,
  usual: createVariant(size, DEFAULT_BREAK_AT),
  never: createVariant(size, 1),
  others: OTHER_LEVELS.map((breakAt) => createVariant(size, breakAt)),
}))

export const breaks: Scenario = {
  id: 'breaks',
  question: 'When should people take a break?',
  setup: `Traders with skill ${SKILL} and $${CASH_PER_PERSON.toLocaleString('en-US')} each.`,
  years: 12,
  games: 10,
  variants: teams.flatMap(({ usual, never, others }) => [usual, ...others, never]),
  measures: [worth, returnPerYear, burnoutsPerYear],
  checks: teams.map(({ size, usual, never }) =>
    beats(usual, never, worth, 0, `Breaks beat working until they burn out, with ${size} people`),
  ),
}
