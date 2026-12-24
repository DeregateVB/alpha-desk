import { beats, staysWithin } from '../checks'
import { returnPerYear, worstFall, worth } from '../measures'
import { TRADER_CANDIDATES } from '../../src/data/traders'
import { createStaffMember } from '../../src/engine/staffMember'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 20_000
/** A new firm may grow with one good trader, but not many times over. */
const MAX_GROWTH = 3
/** Nor may a weak one ruin it. */
const MIN_LEFT = 0.85

/** A weak one is no way to earn much either. */
const MAX_BEGINNER_GROWTH = 1.1

const [star] = [...TRADER_CANDIDATES].sort((a, b) => b.hireCost - a.hireCost)
const PEOPLE = [
  { id: 'beginner', label: 'Beginner', create: () => createTestPerson('trader', 10) },
  { id: 'usual', label: 'Usual first trader', create: () => createTestPerson('trader', 35) },
  ...(star ? [{ id: 'best', label: 'Best trader for hire', create: () => createStaffMember({ ...star, salaryPerMinute: 0 }) }] : []),
]
const HABITS = [
  { id: 'handled', label: 'only what they handle', stretch: false },
  { id: 'stretched', label: 'all the money anyway', stretch: true },
]

const createVariant = (person: (typeof PEOPLE)[number], habit: (typeof HABITS)[number]): Variant => ({
  id: `${person.id}-${habit.id}`,
  label: `${person.label}, ${habit.label}`,
  create: (seed) =>
    withStaff(createGame(seed, CASH), {
      ...person.create(),
      mandate: { budgetShare: 1, stretch: habit.stretch },
    }),
})

const pairs = PEOPLE.map((person) => HABITS.map((habit) => createVariant(person, habit)))
const [beginner, usual, best] = pairs.map(([handled]) => handled)
const weakStretch = pairs[0]?.[1]

export const moneyHandled: Scenario = {
  id: 'money-handled',
  question: 'Does the money that a trader handles keep a new firm from exploding or going under?',
  setup: 'One trader at level 1 without a wage, $20,000 and a budget of 100%.',
  years: 3,
  games: 40,
  variants: pairs.flat(),
  measures: [worth, returnPerYear, worstFall],
  checks: [
    ...(best ? [staysWithin(best, worth, CASH, CASH * MAX_GROWTH, 'The best trader does not make a new firm rich at once')] : []),
    ...(usual && beginner ? [beats(usual, beginner, worth, 0, 'More skill still pays off')] : []),
    ...(beginner ? [staysWithin(beginner, worth, CASH * MIN_LEFT, CASH * MAX_BEGINNER_GROWTH, 'A beginner neither ruins nor makes a firm')] : []),
    ...(beginner && weakStretch
      ? [beats(beginner, weakStretch, worth, 0, 'More money than they handle hurts with a beginner')]
      : []),
  ],
}
