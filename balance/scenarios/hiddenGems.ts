import type { StaffMember } from '../../src/types/game'
import { beats } from '../checks'
import { gainPerYear, returnPerYear, stakesBought, worth } from '../measures'
import { buyAndHold, followTips } from '../players'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 100_000
const HOLD_YEARS = 4

/** Never learns, so that the levels stay apart. */
const createAnalyst = (skill: number): StaffMember => ({
  ...createTestPerson('analyst', skill),
  potential: { limit: skill, guessAt: 0 },
})

const index: Variant = {
  id: 'index',
  label: 'Index fund only',
  create: (seed) => createGame(seed, CASH),
  player: buyAndHold('adx'),
}

const createVariant = (skill: number): Variant => ({
  id: `skill-${skill}`,
  label: `Follows an analyst with skill ${skill}`,
  create: (seed) => withStaff(createGame(seed, CASH), createAnalyst(skill)),
  player: followTips('adx', HOLD_YEARS),
})

const beginner = createVariant(5)
const solid = createVariant(50)
const expert = createVariant(99)

export const hiddenGems: Scenario = {
  id: 'hidden-gems',
  question: 'Is it worth it to follow the tips of an analyst, and only of a good one?',
  setup: `$${CASH / 1000}k in the index fund and one analyst who works for free. The firm puts as much as it may into every find, and sells after ${HOLD_YEARS} years.`,
  years: 10,
  games: 16,
  variants: [index, beginner, createVariant(25), solid, createVariant(75), expert],
  measures: [worth, gainPerYear, returnPerYear, stakesBought],
  checks: [
    beats(index, beginner, worth, 0, 'Blindly following a beginner costs money'),
    beats(solid, index, worth, 0, 'A solid analyst finds companies that pay off'),
    beats(expert, solid, worth, 0, 'More skill finds better companies'),
  ],
}
