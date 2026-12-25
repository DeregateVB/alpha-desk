import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, unwrap, withStaff } from '../balance/setups'
import { EYE_SETTLE_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { EYE_LEVELS, EYE_SOURCES } from '../src/data/eyes'
import { SECTORS } from '../src/data/sectors'
import { assignStaff, buyEye, stopWatching, watchIndustry } from '../src/engine/actions'
import { getAllEyeCosts, getCrowd, getVisibleStocks, readPictures } from '../src/engine/eyes'
import { noteEyes } from '../src/engine/eyeStage'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { getEyesView } from '../src/engine/selectors'
import { getOutlooks } from '../src/engine/signals'
import { setSwitchedOff } from '../src/engine/switches'
import { getUpkeepBreakdown } from '../src/engine/upkeep'
import type { GameState, StockDefinition } from '../src/types/game'

afterEach(() => setSwitchedOff())

const [shops, harbours] = EYE_SOURCES
if (!shops || !harbours) throw new Error('Two sources are needed')
const SECTOR = 'Consumer'

const later = (state: GameState, days: number): GameState => ({ ...state, tick: state.tick + days * TICKS_PER_DAY })
const watching = (): GameState => unwrap(watchIndustry(unwrap(buyEye(createGame(1, 1e9), shops.id)), shops.id, SECTOR))
const settled = (): GameState => later(watching(), EYE_SETTLE_DAYS)
const getStock = (state: GameState): StockDefinition => {
  const [def] = getVisibleStocks(state, shops, SECTOR)
  if (!def) throw new Error('No shop')
  return def
}
/** Customers want this many times as much from the company as it sells. */
const withCustomers = (state: GameState, { id }: StockDefinition, times: number): GameState => {
  const company = state.companies[id]
  if (!company) throw new Error('No company')
  return { ...state, companies: { ...state.companies, [id]: { ...company, demandAnnual: company.revenueAnnual * times } } }
}

test('each company that can be seen is seen by one source only', () => {
  const state = createGame(1, 0)
  for (const { id } of SECTORS) {
    const [first, second] = [shops, harbours].map((source) => getVisibleStocks(state, source, id).map((def) => def.id))
    expect(first?.filter((stock) => second?.includes(stock))).toEqual([])
    expect((first?.length ?? 0) + (second?.length ?? 0)).toBeGreaterThan(0)
  }
})

test('pictures show nothing before there is something to compare, and never another industry', () => {
  const state = watching()
  const def = getStock(state)
  const busy = withCustomers(state, def, 1.4)
  expect(readPictures(busy, shops.id)(def)).toBe(0)
  const ready = withCustomers(settled(), def, 1.4)
  expect(readPictures(ready, shops.id)(def)).toBeGreaterThan(0)
  expect(readPictures(ready, harbours.id)(def)).toBe(0)
  const moved = unwrap(watchIndustry(ready, shops.id, 'Finance', SECTOR))
  expect(readPictures(later(moved, EYE_SETTLE_DAYS), shops.id)(def)).toBe(0)
})

test('they show the customers that are really there', () => {
  const state = settled()
  const def = getStock(state)
  const [busy, quiet] = [withCustomers(state, def, 1.4), withCustomers(state, def, 0.7)]
  expect(getCrowd(busy, def)).toBeGreaterThan(getCrowd(quiet, def))
  expect(readPictures(busy, shops.id)(def)).toBeGreaterThan(0)
  expect(readPictures(quiet, shops.id)(def)).toBeLessThan(0)
})

test('a crowd looks better at first than it is', () => {
  const state = settled()
  const def = getStock(state)
  const { parts, glances } = getOutlooks(withCustomers(state, def, 1.6), getModifiers(state))(def)
  expect(glances[shops.id]).toBeGreaterThan((parts[shops.id] ?? 0) * 1.5)
})

test('only what looks somewhere costs money, and it can only look at so many', () => {
  const bought = unwrap(buyEye(createGame(1, 1e9), shops.id))
  expect(getAllEyeCosts(bought)).toBe(0)
  const state = watching()
  expect(getUpkeepBreakdown(state).pictures).toBe(EYE_LEVELS[0].upkeepPerMinute)
  expect(watchIndustry(state, shops.id, 'Finance').ok).toBe(false)
  expect(watchIndustry(state, shops.id, SECTOR).ok).toBe(false)
  expect(watchIndustry(createGame(1, 1e9), shops.id, SECTOR).ok).toBe(false)
  expect(getAllEyeCosts(unwrap(stopWatching(state, shops.id, SECTOR)))).toBe(0)
  setSwitchedOff(['feature:eyes'])
  expect(getAllEyeCosts(state)).toBe(0)
  expect(buyEye(state, shops.id).ok).toBe(false)
})

test('levels are bought one after the other, up to the last', () => {
  let state = createGame(1, 1e12)
  for (const _ of EYE_LEVELS) state = unwrap(buyEye(state, shops.id))
  expect(state.eyes[shops.id]?.level).toBe(EYE_LEVELS.length)
  expect(buyEye(state, shops.id).ok).toBe(false)
  expect(buyEye(createGame(1, 10), shops.id).ok).toBe(false)
})

test('the page counts the trades that pictures spoke for', () => {
  const person = createTestPerson('trader', 50)
  const state = withStaff(settled(), person)
  const read = { [shops.id]: 0.06, value: 0.02 }
  const opened = { price: 1, signals: {}, expected: 0, believed: 0.05, tempted: 0, trap: null, read, tick: 0 }
  const trade = { tick: state.tick, traderId: person.id, traderName: '', assetId: 'x', actionType: 'sell' as const, shares: 1, total: 1, reason: 'spent', profit: 400, opened }
  const after = noteEyes({ ...state, desk: { ...state.desk, trades: [trade, { ...trade, tick: state.tick - TICKS_PER_DAY }] } })
  expect(after.eyes[shops.id]?.record).toMatchObject({ trades: 1, good: 1 })
  expect(after.eyes[shops.id]?.record.money).toBeCloseTo(300)
  expect(after.eyes[shops.id]?.record.paid).toBeGreaterThan(0)
})

test('it says who can use the pictures, and how well', () => {
  const [weak, strong] = [5, 95].map((skill) => ({ ...createTestPerson('trader', skill), id: `skill-${skill}` }))
  if (!weak || !strong) throw new Error('Nobody')
  let state = withStaff(settled(), weak, strong)
  state = unwrap(assignStaff(unwrap(assignStaff(state, weak.id, { scope: 'sector', sector: SECTOR })), strong.id, { scope: 'sector', sector: SECTOR }))
  const readers = getEyesView(state)[0]?.owned?.fields[0]?.readers
  expect(readers).toHaveLength(2)
  expect(readers?.[0]?.text).not.toBe(readers?.[1]?.text)
})

test('a save keeps it, and broken ones load', () => {
  const state = settled()
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.eyes).toEqual(state.eyes)
  const load = (eyes: unknown) => migrateSave(JSON.parse(JSON.stringify({ ...state, eyes })))?.eyes
  expect(load(undefined)).toEqual({})
  expect(load({ shops: { level: 1, fields: [{ sector: 'Gone' }, { sector: SECTOR }, { sector: 'Finance' }] } })?.shops?.fields).toHaveLength(1)
  expect(load({ shops: 'x', harbours: { level: -1 } })).toEqual({})
})
