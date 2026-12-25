import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { DAYS_PER_YEAR, REPORT_INTERVAL_DAYS, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { getFairValue } from '../src/engine/company'
import { growCompanies } from '../src/engine/growth'
import { getMarket } from '../src/engine/listings'
import { getCompanyFigures, getDaysToReport, getExpectedValue } from '../src/engine/investors'
import { getModifiers } from '../src/engine/modifiers'
import { getPastNews } from '../src/engine/news'
import { PLAYER_ID } from '../src/engine/ownership'
import { migrateSave } from '../src/engine/save'
import { getMarketRows } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'
import type { CompanyLeader, CompanyState, GameState, StockDefinition } from '../src/types/game'
import { runDays } from './helpers'

const getLogi = (): StockDefinition => {
  const def = STOCKS.find(({ id }) => id === 'logi')
  if (!def) throw new Error('logi')
  return def
}
const LOGI = getLogi()

const change = (state: GameState, company: Partial<CompanyState>): GameState => {
  const before = state.companies[LOGI.id]
  if (!before) throw new Error('No company')
  return { ...state, companies: { ...state.companies, [LOGI.id]: { ...before, ...company } } }
}

/** What a share is worth after each quarter, with nothing else going on. */
function watchLeader(leader: CompanyLeader, quarters: number): number[] {
  // Nobody replaces the leader of a company that belongs to the player.
  let state = change(createInitialState(1), { leader, ownerId: PLAYER_ID })
  const others = Object.entries(state.companies).map(([id, c]) => [id, { ...c, ownerId: PLAYER_ID }])
  state = { ...state, companies: Object.fromEntries(others) }
  const mods = getModifiers(state)
  return Array.from({ length: quarters }, () => {
    for (let day = 0; day < REPORT_INTERVAL_DAYS; day++) {
      state = growCompanies({ ...state, tick: state.tick + TICKS_PER_DAY }, TICK_DT, mods)
    }
    return getFairValue(state, LOGI) / LOGI.basePrice
  })
}

test('growth that the team can handle lasts, and growth that is too fast takes itself back', () => {
  const healthy = watchLeader({ skill: 85, boldness: 0.4 }, 16)
  healthy.slice(1).forEach((value, i) => expect(value).toBeGreaterThan((healthy[i] ?? 0) * 0.99))
  expect(healthy.at(-1)).toBeGreaterThan(1.3)

  const hasty = watchLeader({ skill: 50, boldness: 1 }, 16)
  expect(hasty[0]).toBeGreaterThan(1.03)
  expect(Math.min(...hasty)).toBeLessThan(0.9)

  const weak = watchLeader({ skill: 15, boldness: 0.3 }, 16)
  expect(weak.at(-1)).toBeLessThan(0.7)
})

test('investors learn about a company only from its report', () => {
  // By now every company has reported once.
  let state = runDays(createInitialState(2), REPORT_INTERVAL_DAYS)
  while (getDaysToReport(state, LOGI) !== 5) state = runDays(state, 1)
  const before = getExpectedValue(state, LOGI)
  const troubled = change(state, { netMargin: LOGI.company.netMargin * 0.5 })
  expect(getExpectedValue(troubled, LOGI)).toBeCloseTo(before, 0)
  expect(getFairValue(troubled, LOGI)).toBeLessThan(before * 0.7)

  const after = runDays(troubled, 7)
  expect(getExpectedValue(after, LOGI)).toBeLessThan(before * 0.75)
  expect(getCompanyFigures(after, LOGI).profitAnnual).toBeLessThan(
    getCompanyFigures(troubled, LOGI).profitAnnual * 0.75,
  )
  expect(getPastNews(after).some((news) => news.targetName === LOGI.name && news.tone === 'down')).toBe(true)
})

test('growth, reports and price moves survive a reload, and an old save starts without them', { tags: 'slow' }, () => {
  const state = runDays(createInitialState(3), 150)
  expect(Object.keys(state.reports).length).toBe(getMarket(state).stocks.length)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))).toEqual(state)

  const { reports: _reports, ...old } = state
  const companies = Object.entries(state.companies).map(([id, company]) => {
    const { demandAnnual: _demand, leader: _leader, strain: _strain, trust: _trust, ...rest } = company
    return [id, rest]
  })
  const loaded = migrateSave(
    JSON.parse(JSON.stringify({ ...old, companies: Object.fromEntries(companies) })),
  )
  const company = loaded?.companies[LOGI.id]
  expect(company).toMatchObject({ leader: null, strain: 0, trust: 1 })
  expect(company?.demandAnnual).toBe(company?.revenueAnnual)
  expect(loaded?.reports).toEqual({})
  const later = loaded && Object.values(runDays(loaded, 252).companies)
  expect(later?.filter(({ leader }) => leader).length).toBeGreaterThan(STOCKS.length / 3)
})

test('the market list says what moved a stock, the biggest cause first', () => {
  const rows = getMarketRows(runDays(createInitialState(4), 100))
  const reasons = rows.map((row) => row.reasons.map(({ change: part }) => Math.abs(part)))
  expect(reasons.filter((sizes) => sizes.length > 0).length).toBeGreaterThan(40)
  for (const sizes of reasons) expect(sizes).toEqual(sizes.toSorted((a, b) => b - a))
})

/** The point of it all: a good year alone is no reason for a bad one. */
test('a rise does not call for a fall in the next year', { tags: 'slow', timeout: 120_000 }, () => {
  const pairs: [number, number][] = []
  for (const seed of [1, 2]) {
    let state = createInitialState(seed)
    const years: GameState['assets'][] = []
    for (let year = 0; year < 9; year++) years.push((state = runDays(state, 252)).assets)
    for (const { id } of STOCKS) {
      const logs = years.map((assets) => Math.log(assets[id]?.price ?? NaN))
      const moves = logs.slice(1).map((log, i) => log - (logs[i] ?? NaN))
      moves.slice(1).forEach((move, i) => pairs.push([moves[i] ?? NaN, move]))
    }
  }
  const sound = pairs.filter((pair) => pair.every(Number.isFinite))
  const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  const spread = (values: number[]) => Math.sqrt(mean(values.map((v) => (v - mean(values)) ** 2)))
  const [first, second] = [sound.map(([a]) => a), sound.map(([, b]) => b)]
  const together = mean(sound.map(([a, b]) => (a - mean(first)) * (b - mean(second))))
  const link = together / (spread(first) * spread(second))
  expect(link).toBeGreaterThan(-0.25)
  // A year is a few minutes, and what hits an industry lasts longer. So a rise may go on for a while.
  expect(link).toBeLessThan(0.45)
})

test('customers of a company that is gone find someone else over the years', () => {
  const start = createInitialState(4)
  const [giant] = Object.entries(start.companies).sort(([, a], [, b]) => b.demandAnnual - a.demandAnnual)
  const good = giant?.[1].lines[0]?.goodId
  const sector = STOCKS.find(({ company }) => company.productId === good)?.sector
  const { [giant?.[0] ?? '']: _gone, ...companies } = start.companies
  const sum = (state: GameState) =>
    STOCKS.filter((def) => def.sector === sector).reduce(
      (total, { id }) => total + (state.companies[id]?.demandAnnual ?? 0),
      0,
    )
  const mods = getModifiers(start)
  let state: GameState = { ...start, companies }
  const before = sum(state)
  for (let day = 0; day < 5 * DAYS_PER_YEAR; day++) {
    state = growCompanies({ ...state, tick: state.tick + TICKS_PER_DAY }, TICK_DT, mods)
  }
  const missing = sum(start) - before
  expect(missing).toBeGreaterThan(0)
  // Some of them within five years, but not all.
  expect(sum(state) - before).toBeGreaterThan(0.2 * missing)
  expect(sum(state) - before).toBeLessThan(0.8 * missing)
})

test('prices move calmly from one second to the next', () => {
  let state = runDays(createInitialState(4), 100)
  const [steps, minutes]: [number[], number[]] = [[], []]
  const start = state.assets
  for (let day = 0; day < 60; day++) {
    const before = state.assets
    state = runDays(state, 1)
    for (const { id } of getMarket(state).stocks) {
      const [from, to] = [before[id]?.price, state.assets[id]?.price]
      if (from && to) steps.push(Math.abs(to / from - 1))
    }
  }
  for (const { id } of getMarket(state).stocks) {
    const [from, to] = [start[id]?.price, state.assets[id]?.price]
    if (from && to) minutes.push(Math.abs(to / from - 1))
  }
  const middle = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0
  expect(middle(steps)).toBeLessThan(0.004)
  // Calm, but not asleep.
  expect(middle(minutes)).toBeGreaterThan(0.01)
  expect(middle(minutes)).toBeLessThan(0.08)
})
