import type { GameState, StaffMember, StaffRole } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall, worth } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 50_000
const TRADER_SKILL = 40

/** Never learns, so that the levels stay apart. */
const createPerson = (role: StaffRole, skill: number): StaffMember => ({
  ...createTestPerson(role, skill),
  potential: { limit: skill, guessAt: 0 },
})

const withoutTips = (state: GameState): GameState =>
  state.tips.tips.length === 0 ? state : { ...state, tips: { ...state.tips, tips: [] } }

function createPair(skill: number) {
  const create: Variant['create'] = (seed) =>
    withStaff(
      createGame(seed, CASH),
      createPerson('trader', TRADER_SKILL),
      createPerson('analyst', skill),
    )
  return {
    told: { id: `tips-${skill}`, label: `Analyst ${skill}`, create },
    silent: {
      id: `silent-${skill}`,
      label: `Analyst ${skill}, tips ignored`,
      create,
      world: withoutTips,
    },
  }
}

const beginner = createPair(5)
const solid = createPair(50)
const expert = createPair(99)

export const newsTips: Scenario = {
  id: 'news-tips',
  question: 'What is it worth when an analyst hears news early?',
  setup: `A trader with skill ${TRADER_SKILL} and an analyst who covers everything, without wages, and $${CASH / 1000}k in cash. The same games once with the tips and once without.`,
  years: 4,
  games: 24,
  variants: [beginner, solid, expert].flatMap(({ told, silent }) => [told, silent]),
  measures: [worth, returnPerYear, worstFall],
  checks: [
    beats(expert.told, expert.silent, worth, 0, 'Tips of an expert pay off'),
    beats(expert.told, beginner.told, worth, 0, 'An expert is worth more than a beginner'),
  ],
}
