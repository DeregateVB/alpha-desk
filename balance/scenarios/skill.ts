import { MAX_STAFF_LEVEL } from '../../src/data/config'
import { beats, staysWithin } from '../checks'
import { returnPerYear, worstFall, worth } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 15_000
/** The player should feel each one. */
const SKILLS = [1, 10, 20, 30, 50, 70, 99]
/** Return per year that each step must add, as a share of the starting money. */
const MIN_STEP = 0.01
/** A beginner may not be a reliable way to make money. */
const MAX_BEGINNER_RETURN = 0.05

const createVariant = (skill: number): Variant => ({
  id: `skill-${skill}`,
  label: `Skill ${skill}`,
  create: (seed) =>
    withStaff(createGame(seed, CASH), {
      ...createTestPerson('trader', skill),
      // Otherwise the weak ones handle too little money to compare them.
      level: MAX_STAFF_LEVEL,
    }),
})

const variants = SKILLS.map(createVariant)
const [beginner] = variants

export const skill: Scenario = {
  id: 'skill',
  question: 'Does a more skilled trader clearly earn more?',
  setup:
    'One trader at the top level without a wage, all skills equal, $15,000 in cash and the default budget.',
  years: 2,
  games: 60,
  variants,
  measures: [worth, returnPerYear, worstFall],
  checks: [
    ...variants.slice(1).flatMap((variant, i) => {
      const before = variants[i]
      if (!before) return []
      return beats(variant, before, returnPerYear, MIN_STEP, `${variant.label} beats ${before.label}`)
    }),
    ...(beginner
      ? [staysWithin(beginner, returnPerYear, -Infinity, MAX_BEGINNER_RETURN, 'A beginner is no safe income')]
      : []),
  ],
}
