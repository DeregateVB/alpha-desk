import { STOCKS } from '../../src/data/assets'
import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../../src/data/config'
import { LIFE_GOALS } from '../../src/data/lifeGoals'
import { createAccount, setAccount } from '../../src/engine/accounts'
import { getAccountWorth } from '../../src/engine/worth'
import type { GameState, GoalSupport, LifeGoalId, LifeGoalPlan } from '../../src/types/game'
import { percent } from '../format'
import { createGame, createTestPerson, withStaff } from '../setups'
import { isNumber, mean, standardError } from '../statistics'
import type { Check, Measure, Scenario, Variant } from '../types'

const CASH = 100_000
const PEOPLE = 5
const YEARS = 2
const NOBODY = 'nothing'

/** Teaching costs what `TEACHING_EFFORT` says, and saving up costs nothing. */
const GOALS = LIFE_GOALS.filter(({ who, id }) => who === 'trader' && id !== 'mentor' && id !== 'study')
const GROUPS = [NOBODY, ...GOALS.map(({ id }) => id)]

const getId = (group: string, number: number): string => `${group}-${number}`
const each = (group: string): string[] => Array.from({ length: PEOPLE }, (_, i) => getId(group, i))

/** A goal that nobody reaches, so that only the way there counts. */
function createPlan(goalId: LifeGoalId, support?: GoalSupport): LifeGoalPlan {
  const about = goalId === 'expert' ? (STOCKS[0]?.sector ?? null) : null
  const goal = { goalId, about, aboutName: about, start: 0, value: 0, target: Number.MAX_VALUE, sinceTick: 0, endsTick: Number.MAX_SAFE_INTEGER, why: '', ...(support && { support }) }
  return { goal, nextTick: 0, reached: 0, mood: null, past: [] }
}

function createWorld(id: string, label: string, support?: GoalSupport): Variant {
  const people = Object.fromEntries([
    ...each(NOBODY).map((person) => [person, { goal: null, nextTick: Number.MAX_SAFE_INTEGER, reached: 0, mood: null, past: [] }]),
    ...GOALS.flatMap(({ id: goalId }) => each(goalId).map((person) => [person, createPlan(goalId, support)])),
  ])
  const keep = (state: GameState): GameState => ({ ...state, lifeGoals: { ...state.lifeGoals, people } })
  return {
    id,
    label,
    create: (seed) => {
      const ids = GROUPS.flatMap(each)
      const rich = ids.reduce((state, person) => setAccount(state, createAccount(person, person, CASH)), createGame(seed, CASH))
      const model = createTestPerson('trader', 50)
      return keep(withStaff(rich, ...ids.map((person) => ({ ...model, id: person, name: person, accountId: person, level: 20 }))))
    },
    // The goals stay as they are, whatever happens.
    world: keep,
  }
}

const usual = createWorld('usual', 'As they want')
const backed = createWorld('backed', 'You stand behind them', 'back')

const returns = GROUPS.map((group): Measure => ({
  id: group,
  label: GOALS.find(({ id }) => id === group)?.name ?? 'No goal',
  format: percent,
  start: () => ({
    read: (state) =>
      mean(each(group).map((id) => {
        const account = state.accounts[id]
        const years = state.tick / TICKS_PER_DAY / DAYS_PER_YEAR
        return account ? (Math.max(0, getAccountWorth(state, account)) / CASH) ** (1 / years) - 1 : 0
      })),
  }),
}))

/** Within one game, because worlds differ more than people do. */
const staysClose = (variant: Variant, group: Measure, most: number): Check => (results) => {
  const without = results(variant.id, NOBODY)
  const gaps = results(variant.id, group.id).flatMap((value, i) => {
    const other = without[i]
    return isNumber(value) && isNumber(other) ? [value - other] : []
  })
  const [gap, margin] = [mean(gaps), 2 * standardError(gaps)]
  const verdict = Math.abs(gap) + margin <= most ? 'ok' : Math.abs(gap) - margin > most ? 'problem' : 'unclear'
  return { verdict, text: `${variant.label}, ${group.label}: ${percent(gap)} ± ${percent(margin)} a year against no goal, should stay within ${percent(most)}.` }
}

export const lifeGoals: Scenario = {
  id: 'life-goals',
  question: 'Do goals in life make people different, and not simply better or worse?',
  setup: `${PEOPLE} average traders for each goal in one world, each with ${CASH} dollars of their own and a goal that never ends.`,
  years: YEARS,
  games: 8,
  variants: [usual, backed],
  measures: returns,
  checks: [usual, backed].flatMap((variant) => returns.slice(1).map((group) => staysClose(variant, group, 0.04))),
}
