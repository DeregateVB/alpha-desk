import { beats, staysWithin } from '../checks'
import { returnPerYear, worth } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

/** More than anyone below the top can use, so that the level decides. */
const CASH = 2_000_000
const SKILL = 60
const LEVELS = [1, 10, 30, 60, 99]
/** The best level may not turn the desk into a money machine. */
const MAX_RETURN = 0.6

const variants = LEVELS.map(
  (level): Variant => ({
    id: `level-${level}`,
    label: `Level ${level}`,
    create: (seed) =>
      withStaff(createGame(seed, CASH), { ...createTestPerson('trader', SKILL), level }),
  }),
)

export const levels: Scenario = {
  id: 'levels',
  question: 'Is a trader with more experience worth more at the same skill?',
  setup: 'One trader without a wage or skill points, all skills at 60, and $2,000,000 in cash.',
  years: 2,
  games: 40,
  variants,
  measures: [worth, returnPerYear],
  checks: [
    ...variants.slice(1).flatMap((variant, i) => {
      const before = variants[i]
      return before ? [beats(variant, before, worth, 0, `${variant.label} beats ${before.label}`)] : []
    }),
    ...variants
      .slice(-1)
      .map((top) => staysWithin(top, returnPerYear, -Infinity, MAX_RETURN, 'The top is no money machine')),
  ],
}
