import { expect, test } from 'vitest'
import { DAYS_PER_YEAR, MERGER_TICKS, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { MERGERS } from '../src/data/mergers'
import { buyAsset } from '../src/engine/actions'
import { getCompanyPage } from '../src/engine/companyPage'
import { getResults } from '../src/engine/company'
import { getMarket } from '../src/engine/listings'
import { getOffer, joinCompanies, runMergers } from '../src/engine/mergers'
import { getModifiers } from '../src/engine/modifiers'
import { changeOwner } from '../src/engine/ownership'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { GameState, Merger } from '../src/types/game'
import { runDays } from './helpers'
import openDeal from './saves/mergers-v9.json'

const start = { ...createInitialState(1), tick: TICKS_PER_DAY }
const mods = getModifiers(start)

/** Only the stage of the mergers, day by day, until a deal is announced. */
function findMerger(state: GameState): { state: GameState; merger: Merger } {
  for (let day = 0; day < 200 * DAYS_PER_YEAR; day++) {
    state = runMergers({ ...state, tick: state.tick + TICKS_PER_DAY }, TICK_DT, mods)
    const [merger] = state.mergers
    // Before that, people only talk about it.
    if (merger && !merger.isRumour) return { state, merger }
  }
  throw new Error('No merger')
}

const getPrice = (state: GameState, id: string) => state.assets[id]?.price ?? 0
const getCompany = (state: GameState, id: string) => {
  const company = state.companies[id]
  if (!company) throw new Error(id)
  return company
}
const closeNow = (state: GameState) => runMergers({ ...state, tick: state.tick + MERGER_TICKS }, TICK_DT, mods)

const found = findMerger(start)
const withPay = (pay: Merger['pay']): { state: GameState; merger: Merger } => {
  const amount = pay === 'cash' ? 30 : 0.5
  const merger = { ...found.merger, pay, amount }
  const bought = buyAsset({ ...found.state, mergers: [merger] }, merger.targetId, 10)
  if (!bought.ok) throw new Error(bought.error)
  return { state: bought.state, merger }
}

test('a deal has a true reason, and the offer is above the price', () => {
  const { state, merger } = found
  const reason = MERGERS.find(({ id }) => id === merger.reasonId)
  expect(getOffer(state, merger)).toBeCloseTo(getPrice(state, merger.targetId) * (1 + (reason?.premium ?? 0)))
  const { byId } = getMarket(state)
  const [buyer, target] = [byId.get(merger.buyerId), byId.get(merger.targetId)]
  if (buyer?.kind !== 'stock' || target?.kind !== 'stock') throw new Error('No stocks')
  expect(buyer.sector).toBe(target.sector)
  expect(state.journal[0]?.kind).toBe('mergerPlanned')
})

test('the price goes to the offer within moments', () => {
  const { state, merger } = found
  const after = runDays(state, 30)
  expect(after.mergers).toContainEqual(merger)
  expect(getPrice(after, merger.targetId) / getOffer(after, merger)).toBeGreaterThan(0.95)
  expect(getPrice(after, merger.targetId) / getOffer(after, merger)).toBeLessThan(1.05)
})

test('cash is paid for every share', () => {
  const { state, merger } = withPay('cash')
  const cash = state.accounts.firm.cash
  const after = closeNow(state)
  expect(after.accounts.firm.cash).toBeCloseTo(cash + 10 * 30)
  expect(after.accounts.firm.holdings).not.toHaveProperty(merger.targetId)
  expect(getMarket(after).byId.has(merger.targetId)).toBe(false)
  expect(after.companies).not.toHaveProperty(merger.targetId)
})

test('shares turn into shares of the buyer, and their cost stays the same', () => {
  const { state, merger } = withPay('shares')
  const position = {
    traderId: 'tess', accountId: 'firm', assetId: merger.targetId, shares: 10,
    costBasis: 100, costs: 1, openedTick: 0, research: null,
  }
  const before = { ...state, desk: { ...state.desk, positions: [position] } }
  const old = before.accounts.firm.holdings[merger.targetId]
  const after = closeNow(before)
  expect(after.accounts.firm.cash).toBeCloseTo(state.accounts.firm.cash)
  expect(after.accounts.firm.stats.realizedPnl).toBeCloseTo(state.accounts.firm.stats.realizedPnl)
  const now = after.accounts.firm.holdings[merger.buyerId]
  expect(now?.shares).toBeCloseTo(5)
  expect(now?.costBasis).toBeCloseTo(old?.costBasis ?? 0)
  expect(after.desk.positions).toEqual([{ ...position, assetId: merger.buyerId, shares: 5 }])
})

test('two companies become one, with the sales and the know-how of both', () => {
  const { state, merger } = found
  const buyer = getCompany(state, merger.buyerId)
  const target = getCompany(state, merger.targetId)
  const joined = joinCompanies(buyer, target)
  expect(joined.revenueAnnual).toBeCloseTo(buyer.revenueAnnual + target.revenueAnnual)
  expect(joined.lines.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1)
  for (const line of [...buyer.lines, ...target.lines]) {
    const best = joined.lines.find(({ goodId }) => goodId === line.goodId)
    expect(best?.technology).toBeGreaterThanOrEqual(line.technology)
  }
  const sum = getResults(state, buyer).profitAnnual + getResults(state, target).profitAnnual
  expect(getResults(state, joined).profitAnnual).toBeGreaterThan(0.8 * sum)
})

test('a deal falls through when a company has a new owner', () => {
  const { state, merger } = found
  const companies = changeOwner(state.companies, merger.targetId, merger.buyerId)
  if (!companies) throw new Error('No new owner')
  const after = closeNow({ ...state, companies })
  expect(after.companies).toHaveProperty(merger.targetId)
  expect(after.journal.some(({ kind }) => kind === 'mergerFailed')).toBe(true)
})

test('a save keeps deals, and drops those about stocks that are gone', () => {
  const { state, merger } = found
  const load = (value: unknown) => migrateSave(JSON.parse(JSON.stringify(value)))
  expect(load(state)?.mergers).toEqual([merger])
  expect(load({ ...state, mergers: [{ ...merger, targetId: 'gone' }] })?.mergers).toEqual([])
  const { mergers: _, ...older } = state
  expect(load(older)?.mergers).toEqual([])
})

test('a real game with an open deal goes on from its save', { tags: 'slow' }, () => {
  const state = migrateSave(openDeal)
  if (!state) throw new Error('No save')
  const [merger] = state.mergers
  if (!merger) throw new Error('No deal')
  // Losses pull the price down hard, but nobody leaves money on the table.
  const during = runDays(state, 20)
  expect(getPrice(during, merger.targetId) / getOffer(during, merger)).toBeGreaterThan(0.95)
  const after = runDays(state, MERGER_TICKS / TICKS_PER_DAY)
  expect(after.mergers).not.toContainEqual(merger)
  expect(after.companies).not.toHaveProperty(merger.targetId)
  expect(getCompanyPage(after, merger.buyerId)?.merger).toBeNull()
})
