import { expect, test } from 'vitest'
import { FUND_REVIEW_DAYS } from '../src/data/config'
import { ETFS, STOCKS } from '../src/data/assets'
import { getPriceLevel } from '../src/engine/fundMembers'
import { listOwnCompany } from '../src/engine/actions'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import type { EtfDefinition, GameState } from '../src/types/game'
import { runDays, withCompany } from './helpers'

const getFund = (state: GameState, id: string): EtfDefinition => {
  const fund = getMarket(state).etfs.find((def) => def.id === id)
  if (!fund) throw new Error(`No fund ${id}`)
  return fund
}
const getMembers = (state: GameState, id: string): string[] =>
  getFund(state, id).constituents.map(({ assetId }) => assetId)
const priceOf = (state: GameState, id: string): number => state.assets[id]?.price ?? NaN

test('every stock is in the fund of its industry and in the whole market', () => {
  const state = createInitialState(1)
  for (const { id, sector } of STOCKS) {
    const holders = ETFS.filter(({ constituents }) => constituents.some(({ assetId }) => assetId === id))
    expect(holders.map((fund) => fund.sector)).toContain(sector)
    expect(getMembers(state, 'fund-market')).toContain(id)
  }
  expect(getFund(state, 'fund-dividend').dividendYieldAnnual).toBeGreaterThan(0.035)
})

test('the own company gets into the funds like any other, without a jump of their price', () => {
  const listed = listOwnCompany(withCompany(), 0.25)
  if (!listed.ok) throw new Error(listed.error)
  const before = runDays(listed.state, FUND_REVIEW_DAYS - 1)
  expect(getMembers(before, 'fund-market')).not.toContain('own-0')
  const after = runDays(before, 1)
  for (const id of ['fund-market', 'fund-consumer', 'fund-small']) {
    expect(getMembers(after, id)).toContain('own-0')
    expect(priceOf(after, id) / priceOf(before, id)).toBeCloseTo(1, 1)
    expect(getPriceLevel(after, getFund(after, id))).toBeCloseTo(priceOf(after, id) / 100)
  }
  const saved = migrateSave(JSON.parse(JSON.stringify(after)))
  expect(saved?.listings).toEqual(after.listings)
})

test('a fund of an industry never replaces a closed company with one from elsewhere', () => {
  const start = runDays(createInitialState(9), 10)
  const lost = getFund(start, 'fund-technology').constituents.find(({ assetId }) => assetId === 'nova')
  const after = closeCompany(start, 'nova')
  const members = getMembers(after, 'fund-technology')
  expect(members).toHaveLength(getMembers(start, 'fund-technology').length - 1)
  expect(members.every((id) => getMarket(after).byId.get(id)?.sector === 'Technology')).toBe(true)
  const novaPart = (lost?.weight ?? 0) * (priceOf(start, 'nova') / 120) * 100
  expect(priceOf(after, 'fund-technology')).toBeCloseTo(priceOf(start, 'fund-technology') - novaPart)
})

test('a save from before a fund existed starts it with the stocks that are there', () => {
  const after = closeCompany(runDays(createInitialState(9), 10), 'nova')
  const old = JSON.parse(JSON.stringify(after)) as GameState
  delete old.listings.funds['fund-technology']
  delete old.assets['fund-technology']
  const loaded = migrateSave(old)
  if (!loaded) throw new Error('The save did not load')
  const fund = getFund(loaded, 'fund-technology')
  expect(fund.constituents.map(({ assetId }) => assetId)).not.toContain('nova')
  expect(fund.constituents.reduce((sum, { weight }) => sum + weight, 0)).toBeCloseTo(1)
})
