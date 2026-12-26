import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../../src/data/config'
import { createAccount, setAccount } from '../../src/engine/accounts'
import { getAccountWorth } from '../../src/engine/worth'
import type { GameState, TradeThought } from '../../src/types/game'
import { percent } from '../format'
import { createGame, createTestPerson, withStaff } from '../setups'
import { isNumber, mean, standardError } from '../statistics'
import type { Check, Measure, Scenario, Variant } from '../types'

const CASH = 100_000
const PEOPLE = 6
const YEARS = 2
const SKILLS = [20, 50, 85]
const MOST = 0.03

const each = (skill: number, remembers: boolean): string[] =>
  Array.from({ length: PEOPLE }, (_, i) => `${remembers ? 'remembers' : 'forgets'}-${skill}-${i}`)
const FORGETFUL = new Set(SKILLS.flatMap((skill) => each(skill, false)))

/** Half of the people forget everything at once, so both live in the same world. */
const forget = (state: GameState): GameState => {
  const list = Object.entries(state.memories)
  return list.some(([id]) => FORGETFUL.has(id)) ? { ...state, memories: Object.fromEntries(list.filter(([id]) => !FORGETFUL.has(id))) } : state
}

const world: Variant = {
  id: 'one-world',
  label: 'One world',
  create: (seed) => {
    const people = SKILLS.flatMap((skill) =>
      [true, false].flatMap((remembers) =>
        each(skill, remembers).map((id) => ({ ...createTestPerson('trader', skill), id, name: id, accountId: id, level: 20 })),
      ),
    )
    return withStaff(people.reduce((state, { id }) => setAccount(state, createAccount(id, id, CASH)), createGame(seed, CASH)), ...people)
  },
  world: forget,
}

const getReturn = (state: GameState, ids: readonly string[]): number => {
  const years = state.tick / TICKS_PER_DAY / DAYS_PER_YEAR
  return mean(ids.map((id) => {
    const account = state.accounts[id]
    return account ? (Math.max(0, getAccountWorth(state, account)) / CASH) ** (1 / years) - 1 : 0
  }))
}

const returns = SKILLS.flatMap((skill) =>
  [true, false].map((remembers): Measure => ({
    id: `${remembers ? 'remembers' : 'forgets'}-${skill}`,
    label: `Skill ${skill}, ${remembers ? 'remembers' : 'forgets'}`,
    format: percent,
    start: () => ({ read: (state) => getReturn(state, each(skill, remembers)) }),
  })),
)

/** Counts the purchases of people who remember, and those of a stock that means something to them. */
const countPurchases = (id: string, label: string, isMeant: (thought: TradeThought) => boolean): Measure => ({
  id,
  label,
  format: percent,
  start: () => {
    let seen = -1
    let all = 0
    let meant = 0
    return {
      watch: ({ desk, tick }) => {
        for (const { tick: at, traderId, actionType, thought } of desk.trades) {
          if (at <= seen) break
          if (actionType !== 'buy' || !thought || FORGETFUL.has(traderId)) continue
          all++
          if (isMeant(thought)) meant++
        }
        seen = tick
      },
      read: () => (all > 0 ? meant / all : null),
    }
  },
})

const bought = [
  countPurchases('back-to-wins', 'Purchases that reminded them of a win', ({ memory }) => (memory?.gain ?? 0) > 0),
  countPurchases('back-to-losses', 'Purchases that reminded them of a loss', ({ memory }) => (memory?.gain ?? 0) < 0),
  countPurchases('decided', 'Purchases that a memory decided', ({ nature }) => nature === 'memory'),
]

const kept: Measure = {
  id: 'kept',
  label: 'Stocks that somebody remembers',
  format: (value) => value.toFixed(1),
  start: () => ({ read: ({ memories }) => Object.values(memories).reduce((sum, list) => sum + list.length, 0) / (SKILLS.length * PEOPLE) }),
}

const staysClose = (skill: number): Check => (results) => {
  const without = results(world.id, `forgets-${skill}`)
  const gaps = results(world.id, `remembers-${skill}`).flatMap((value, i) => {
    const other = without[i]
    return isNumber(value) && isNumber(other) ? [value - other] : []
  })
  const [gap, margin] = [mean(gaps), 2 * standardError(gaps)]
  const verdict = Math.abs(gap) + margin <= MOST ? 'ok' : Math.abs(gap) - margin > MOST ? 'problem' : 'unclear'
  return { verdict, text: `Skill ${skill}: ${percent(gap)} ± ${percent(margin)} a year with memories against without, should stay within ${percent(MOST)}.` }
}

export const memories: Scenario = {
  id: 'memories',
  question: 'Do memories of stocks make people different, without making them much better or worse?',
  setup: `${PEOPLE} traders of each kind in one world, each with ${CASH} dollars of their own. Half of them forget every stock at once.`,
  years: YEARS,
  games: 8,
  variants: [world],
  measures: [...returns, ...bought, kept],
  checks: SKILLS.map(staysClose),
}
