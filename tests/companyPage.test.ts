import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { getCompanyFigures } from '../src/engine/investors'
import { getCompanyDirectory, getCompanyPage } from '../src/engine/companyPage'
import { startEvent } from '../src/engine/events'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import type { GameState } from '../src/types/game'

const state = createInitialState()
const stock = STOCKS[0]!
const fact = (s: GameState, id: string, factId: string) =>
  getCompanyPage(s, id)?.facts.find((entry) => entry.id === factId)

test('every listed company has a page whose figures are those of the engine', () => {
  expect(getCompanyDirectory(state)).toHaveLength(STOCKS.length)
  for (const def of STOCKS) {
    const page = getCompanyPage(state, def.id)!
    const figures = getCompanyFigures(state, def)
    expect(page.entry.marketCap).toBe(figures.marketCap)
    expect(fact(state, def.id, 'priceEarnings')?.value).toBe(figures.priceEarnings)
    expect(page.sector[page.sectorRank - 1]?.id).toBe(def.id)
    expect(page.products[0]?.id).toBe(def.company.productId)
    for (const { value } of page.facts) expect(Number.isFinite(value)).toBe(true)
  }
})

test('customers of a company see it as a maker of what they buy', () => {
  const pages = STOCKS.map(({ id }) => getCompanyPage(state, id)!)
  expect(pages.some(({ customers }) => customers.length > 0)).toBe(true)
  for (const page of pages) {
    for (const customer of page.customers) {
      const makers = getCompanyPage(state, customer.id)!.inputs.flatMap((input) => input.makers)
      expect(makers.map(({ id }) => id)).toContain(page.entry.id)
    }
  }
})

test('a company that loses money has no P/E, and the page still works', () => {
  const company = { ...state.companies[stock.id]!, netMargin: -0.1 }
  const losing = { ...state, companies: { ...state.companies, [stock.id]: company } }
  expect(fact(losing, stock.id, 'priceEarnings')?.value).toBeNull()
  expect(fact(losing, stock.id, 'margin')?.value).toBeLessThan(0)
})

test('a page only has news that hits the company', () => {
  const other = STOCKS.find(({ sector }) => sector !== stock.sector)!
  const hit = startEvent(state, 'strong-earnings', { reach: 'company', assetId: stock.id })
  expect(getCompanyPage(hit, stock.id)!.activeNews).toHaveLength(1)
  expect(getCompanyPage(hit, other.id)!.activeNews).toHaveLength(0)
  const over = { ...hit, events: { ...hit.events, active: [] } }
  expect(getCompanyPage(over, stock.id)!.pastNews).toHaveLength(1)
  expect(getCompanyPage(over, other.id)!.pastNews).toHaveLength(0)
})

test('a company that is gone, or never existed, has no page', () => {
  expect(getCompanyPage(closeCompany(state, stock.id), stock.id)).toBeNull()
  expect(getCompanyPage(state, 'nobody')).toBeNull()
})
