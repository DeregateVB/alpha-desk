import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { COMPANY_ROOM, FORMER_STOCKS_KEPT, STARTING_COMPANIES, TICK_DT, TICKS_PER_DAY , LISTING_SPARE } from '../src/data/config'
import { NAME_ENDS } from '../src/data/companyNames'
import { GOODS } from '../src/data/goods'
import { SECTORS } from '../src/data/sectors'
import { countHiddenCompanies, getCompanyDirectory } from '../src/engine/companyPage'
import { getResults } from '../src/engine/company'
import { foundCompany, foundStartingCompanies, getStockGaps, processFoundings } from '../src/engine/founding'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { getModifiers } from '../src/engine/modifiers'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import type { CompanyState, GameState } from '../src/types/game'
import { runDays } from './helpers'

const getFounded = (state: GameState): [string, CompanyState][] =>
  Object.entries(state.companies).filter(([id]) => id.startsWith('founded-'))

test('a new game starts with small companies that nobody sees yet', () => {
  const state = createInitialState(1)
  const founded = getFounded(state)
  expect(founded.length).toBeGreaterThan(STARTING_COMPANIES * 0.9)
  expect(countHiddenCompanies(state)).toBe(founded.length)
  expect(getCompanyDirectory(state).length).toBe(STOCKS.length)
  expect(new Set(founded.map(([, { name }]) => name)).size).toBe(founded.length)
  expect(new Set(founded.map(([, { lines }]) => lines[0]?.goodId)).size).toBeGreaterThan(15)
  expect(foundStartingCompanies(state, 1).tick).toBe(0)
})

test('founders go where few others are and prices are good', () => {
  const [good] = GOODS.filter(({ sector }) => sector)
  if (!good) throw new Error('No good')
  const base = { ...createInitialState(1), companies: {} }
  const count = (state: GameState) => {
    let found = 0
    for (let seed = 1; seed <= 400; seed++) {
      const { companies } = foundCompany(state, 'new', seed * 7919).state
      if (companies.new?.lines[0]?.goodId === good.id) found++
    }
    return found
  }
  const dear = { ...base, goods: { ...base.goods, [good.id]: { price: 3 } } }
  expect(count(dear)).toBeGreaterThan(count(base) * 2)
})

test('companies come, fail and go public, and the world does not overflow', { tags: 'slow' }, () => {
  // Large companies fail rarely, so some gaps are there from the start.
  const lost = STOCKS.filter(({ sector }) => sector === 'Technology').slice(0, 4)
  let state = lost.reduce((next, { id }) => closeCompany(next, id), createInitialState(2))
  const known = new Set(Object.keys(state.companies))
  let failed = 0
  for (let quarter = 0; quarter < 32; quarter++) {
    const before = Object.keys(state.companies)
    state = runDays(state, 63)
    for (const id of before) if (!Object.hasOwn(state.companies, id)) failed++
    for (const id of Object.keys(state.companies)) known.add(id)
  }
  expect(known.size - STOCKS.length - STARTING_COMPANIES).toBeGreaterThan(40)
  expect(failed).toBeGreaterThan(20)
  expect(Object.keys(state.companies).length).toBeLessThan(COMPANY_ROOM)

  const newcomers = getMarket(state).stocks.filter(({ id }) => id.startsWith('founded-'))
  expect(newcomers.length).toBeGreaterThan(0)
  // An industry that lacks good companies is filled up while another may have one more, so the total can pass the start by a few.
  expect(getMarket(state).stocks.length).toBeLessThanOrEqual(STOCKS.length * 1.01)
  for (const gap of getStockGaps(state).values()) expect(gap).toBeGreaterThanOrEqual(-LISTING_SPARE)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))).toEqual(state)
})

test('fixed costs weigh on a small company, and a save keeps only sound ones', () => {
  const state = createInitialState(3)
  const [entry] = getFounded(state)
  if (!entry) throw new Error('Nothing founded')
  const [id, company] = entry
  const free = { ...company, fixedCostsAnnual: 0 }
  expect(getResults(state, free).profitAnnual - getResults(state, company).profitAnnual).toBeCloseTo(
    company.fixedCostsAnnual ?? 0,
  )
  const broken = { ...state, companies: { ...state.companies, [id]: { ...company, fixedCostsAnnual: 'much' } } }
  expect(migrateSave(JSON.parse(JSON.stringify(broken)))?.companies[id]).not.toHaveProperty('fixedCostsAnnual')
})

test('names fit sectors that exist', () => {
  const sectors: string[] = SECTORS.map(({ id }) => id)
  for (const sector of Object.keys(NAME_ENDS)) {
    if (sector !== 'other') expect(sectors).toContain(sector)
  }
})

/** Plays only the founding and listing of companies, which is much faster than whole days. */
function found(state: GameState, days: number): GameState {
  const mods = getModifiers(state)
  for (let day = 0; day < days; day++) {
    state = processFoundings({ ...state, tick: state.tick + TICKS_PER_DAY }, TICK_DT, mods)
  }
  return state
}

test('a lost stock is replaced from its own industry, and never by more than one', () => {
  const full = createInitialState(4)
  expect(Math.max(...getStockGaps(full).values())).toBe(0)
  expect(getMarket(found(full, 3_000)).stocks.length).toBe(STOCKS.length)

  const lost = STOCKS.filter(({ sector }) => sector === 'Healthcare').slice(0, 3)
  const poorer = lost.reduce((state, { id }) => closeCompany(state, id), full)
  expect(getStockGaps(poorer).get('Healthcare')).toBeGreaterThan(0.1)
  const large = Object.entries(poorer.companies).map(([id, company]): [string, CompanyState] =>
    id.startsWith('founded-') ? [id, { ...company, revenueAnnual: 400_000_000 }] : [id, company],
  )
  const next = found({ ...poorer, companies: Object.fromEntries(large) }, 6_000)
  const newcomers = getMarket(next).stocks.filter(({ id }) => id.startsWith('founded-'))
  expect(newcomers.length).toBeGreaterThan(0)
  expect(newcomers.length).toBeLessThanOrEqual(lost.length)
  expect(newcomers.every(({ sector }) => sector === 'Healthcare')).toBe(true)
})

test('only the latest former newcomers are remembered, but every stock of the list', () => {
  const state = createInitialState(5)
  const [first, second] = STOCKS
  if (!first || !second) throw new Error('No stocks')
  const old = Object.fromEntries(
    Array.from({ length: FORMER_STOCKS_KEPT }, (_, i) => [`founded-old-${i}`, { ticker: `O${i}`, name: `Old ${i}` }]),
  )
  const removed = { [first.id]: { ticker: first.ticker, name: first.name }, ...old }
  const base = { ...state, listings: { ...state.listings, removed } }
  const next = closeCompany(base, second.id).listings.removed
  expect(Object.keys(next)).toEqual([...Object.keys(removed), second.id])

  const tooMany = { ...base, listings: { ...base.listings, removed: { ...removed, 'founded-x': { ticker: 'X', name: 'X' } } } }
  const kept = closeCompany(tooMany, second.id).listings.removed
  expect(Object.hasOwn(kept, 'founded-old-0')).toBe(false)
  expect(Object.hasOwn(kept, first.id)).toBe(true)
  expect(Object.hasOwn(kept, 'founded-x')).toBe(true)
})
