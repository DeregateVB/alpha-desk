import { TICKS_PER_YEAR } from '../../src/data/config'
import { addAutomationRule, toggleAutomationRule, updateAutomationRule } from '../../src/engine/actions'
import type { GameState } from '../../src/types/game'
import { count, percent } from '../format'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

const CASH = 50_000
const SKILLS = [20, 60]
/** The same rules with other numbers, as a player would try them. */
const TRIES: Readonly<Record<string, readonly number[]>> = {
  'stop-loss': [8, 20],
  'take-profit': [8, 20, 40],
}

function withRule(state: GameState, templateId: string, threshold: number): GameState {
  const added = unwrap(addAutomationRule(state, templateId))
  const id = added.automation.rules.at(-1)?.id ?? ''
  return unwrap(toggleAutomationRule(unwrap(updateAutomationRule(added, id, { threshold })), id))
}

/** What the card compares settings by, in the unit of `returnPerYear`. */
const shownPerYear: Measure = {
  id: 'shownPerYear',
  label: 'What the rule compares by, per year',
  format: percent,
  start: (start) => ({
    read: (state) =>
      state.automation.results.tries.reduce((sum, { effect }) => sum + effect, 0) /
      ((state.tick - start.tick) / TICKS_PER_YEAR),
  }),
}

const orders: Measure = {
  id: 'ruleOrders',
  label: 'Judged orders',
  format: count,
  start: () => ({ read: (state) => state.automation.results.tries.reduce((sum, t) => sum + t.orders, 0) }),
}

const variants = SKILLS.flatMap((skill): Variant[] => {
  const create = (seed: number) => withStaff(createGame(seed, CASH), createTestPerson('trader', skill))
  return [
    { id: `${skill}-none`, label: `Skill ${skill}, no rule`, create },
    ...Object.entries(TRIES).flatMap(([id, thresholds]) =>
      thresholds.map((threshold): Variant => ({
        id: `${skill}-${id}-${threshold}`,
        label: `Skill ${skill}, ${id.replace('-', ' ')} at ${threshold}%`,
        create: (seed) => withRule(create(seed), id, threshold),
      })),
    ),
  ]
})

export const ruleTuning: Scenario = {
  id: 'rule-tuning',
  question: 'Does the number of a house rule matter, and does its card compare settings correctly?',
  setup: 'One trader without a wage and $50,000. One rule for every trade, with different numbers.',
  years: 6,
  games: 10,
  variants,
  measures: [returnPerYear, worstFall, shownPerYear, orders],
  // To be read, not judged: the order of the first and the third column should agree. The third is not what the firm gains, see `docs/desk.md`.
  checks: [],
}
