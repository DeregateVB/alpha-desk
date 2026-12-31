import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, withStaff } from '../balance/setups'
import { AWAY_DAYS, AWAY_MOST, TICKS_PER_DAY } from '../src/data/config'
import { ANALYST_ARCHETYPES } from '../src/data/analysts'
import { TRADER_ARCHETYPES } from '../src/data/traders'
import { ROLES } from '../src/data/roles'
import { findReassigned } from '../src/engine/desk'
import { getMarket } from '../src/engine/listings'
import { covers } from '../src/engine/staffMember'
import { getWatchlist, getWatchlistSize, looksAway } from '../src/engine/watchlist'
import type { GameState } from '../src/types/game'
import { setSwitchedOff } from '../src/engine/switches'
import { runDays } from './helpers'

afterEach(() => setSwitchedOff())

const create = (skill: number, level = 20): GameState => {
  const base = createGame(2, 100_000)
  return withStaff(base, { ...createTestPerson('trader', skill), level, assignment: { scope: 'sector', sector: getMarket(base).stocks[0]!.sector } })
}
/** As if they had found nothing for so long. */
const makeQuiet = (state: GameState, days: number): GameState => {
  const later = { ...state, tick: days * TICKS_PER_DAY }
  return { ...later, desk: { ...later.desk, quiet: { [later.staff[0]!.id]: 0 } } }
}

test('somebody whose industry has nothing looks at a few other stocks, and a veteran at more', () => {
  const count = (skill: number, days: number) => {
    const state = makeQuiet(create(skill), days)
    const trader = state.staff[0]!
    return getWatchlist(state, trader).filter((def) => !covers(trader.assignment, def)).length
  }
  expect(count(90, AWAY_DAYS - 1)).toBe(0)
  const [weak, strong] = [count(10, AWAY_DAYS + 1), count(90, AWAY_DAYS + 1)]
  expect(strong).toBeGreaterThan(weak)
  expect(strong).toBeLessThan(40)
  setSwitchedOff(['feature:spillover'])
  expect(count(90, AWAY_DAYS + 1)).toBe(0)
  setSwitchedOff()
  // A client decides what is bought with their money.
  const state = makeQuiet(create(90), AWAY_DAYS + 1)
  expect(looksAway(state, state.staff[0]!)).toBe(true)
  expect(looksAway(state, { ...state.staff[0]!, assignment: { scope: 'macro' } })).toBe(false)
})

test('trades outside the field stay few and are not sold at once', () => {
  let state = create(70)
  let most = 0
  for (let day = 0; day < 600; day++) {
    state = runDays(state, 1)
    const trader = state.staff[0]!
    if (trader.assignment.scope === 'macro') continue
    const away = state.desk.positions.filter(({ isAway }) => isAway)
    most = Math.max(most, away.length)
    expect(findReassigned(trader, away, getMarket(state))).toBeNull()
  }
  expect(most).toBeLessThanOrEqual(AWAY_MOST.best)
})

test('experience widens the view as well as skill', () => {
  const size = (skill: number, level: number) => getWatchlistSize({ ...createTestPerson('trader', skill), level })
  expect(size(20, 1)).toBeLessThan(size(20, 60))
  expect(size(90, 150)).toBeGreaterThan(4 * size(10, 1))
})

test('every type beside the all-rounders has a nature with a price to it', () => {
  const plain = new Set(['intern', 'junior-trader'])
  for (const { id, role, nature, primarySkill } of [...TRADER_ARCHETYPES, ...ANALYST_ARCHETYPES]) {
    expect(ROLES[role].skills).toContain(primarySkill)
    if (plain.has(id)) continue
    const drawbacks = [
      ...Object.entries(nature?.modifiers ?? {}).filter(([key, value]) => (key === 'slipMult' || key === 'burnoutRateMult' || key === 'temptationMult' || key === 'lookMult' ? value > 1 : value < 1)),
      ...Object.values(nature?.sees ?? {}).filter((points) => points < 0),
    ]
    expect(drawbacks.length, id).toBeGreaterThan(0)
  }
})
