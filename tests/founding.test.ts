import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { COMPANY_ROOM, LISTING_MIN_REVENUE, LISTING_ROOM, STARTING_COMPANIES } from '../src/data/config'
import { NAME_ENDS } from '../src/data/companyNames'
import { GOODS } from '../src/data/goods'
import { SECTORS } from '../src/data/sectors'
import { countHiddenCompanies, getCompanyDirectory } from '../src/engine/companyPage'
import { getResults } from '../src/engine/company'
import { foundCompany, foundStartingCompanies } from '../src/engine/founding'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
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

test('companies come, fail and go public, and the world does not overflow', { tags: 'slow', timeout: 120_000 }, () => {
  let state = createInitialState(2)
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
  expect(getMarket(state).stocks.length).toBeLessThanOrEqual(LISTING_ROOM)
  for (const { company } of newcomers) {
    expect(company.revenueAnnual).toBeGreaterThanOrEqual(LISTING_MIN_REVENUE)
  }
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
