import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, withStaff } from '../balance/setups'
import { OPTION_DAYS, OPTION_LIMITS, OPTION_MOST_PAID } from '../src/data/config'
import { FIRM_ID } from '../src/engine/accounts'
import { getContracts, getContractWorth, getAskPrice, getExpectedPayout, getFairPrice, getSpread, getSwing, getUnitPayout } from '../src/engine/options'
import { mayTradeOptions, settleOptionsOn } from '../src/engine/desk/optionOrders'
import { migrateSave } from '../src/engine/save'
import { setSwitchedOff } from '../src/engine/switches'
import { getAccountWorth } from '../src/engine/worth'
import type { GameState } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const create = (seed: number, skill = 75): GameState =>
  withStaff(createGame(seed, 200_000), { ...createTestPerson('trader', skill), archetypeId: 'options-trader', level: 30 })
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))

test('a price is what it pays on average, and never more than the seller puts aside', () => {
  // Counted by hand: many ends of a price with this swing.
  const [mean, spread] = [104, 0.12]
  for (const kind of ['call', 'put'] as const) {
    let sum = 0
    const count = 4_000
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5) / count
      // The usual bell curve by its logistic look-alike would be off, so turn the share into a step by search.
      let [low, high] = [-6, 6]
      for (let n = 0; n < 40; n++) {
        const middle = (low + high) / 2
        if (getShare(middle) < u) low = middle
        else high = middle
      }
      sum += getUnitPayout(kind, mean * Math.exp(spread * low - (spread * spread) / 2), 100)
    }
    expect(getExpectedPayout(kind, mean, 100, spread)).toBeCloseTo(sum / count, 1)
    expect(getExpectedPayout(kind, kind === 'call' ? 900 : 1, 100, spread)).toBeCloseTo(100 * OPTION_MOST_PAID, 5)
  }
  expect(getSwing({ history: [100] })).toBeGreaterThan(0)
  expect(getSwing({ history: Array(60).fill(100) })).toBeGreaterThan(0)
})
/** Chance below `x`, added up in small steps. */
const getShare = (x: number): number => {
  let sum = 0
  for (let at = -7; at < x; at += 0.02) sum += Math.exp(-(Math.min(x, at + 0.01) ** 2) / 2) * Math.min(0.02, x - at)
  return sum / Math.sqrt(2 * Math.PI)
}

test('chance alone loses to the seller, and what they expected counts only once', () => {
  const price = 50
  for (const kind of ['call', 'put'] as const) {
    for (const growth of [-0.08, 0, 0.08]) {
      const usual = getExpectedPayout(kind, price * (1 + growth), price, getSpread(0.13, OPTION_DAYS))
      expect(getAskPrice(kind, price, price, 0.13, OPTION_DAYS, growth)).toBeGreaterThan(usual)
      // Once the price is where they expected it, they expect no more.
      const there = price * (1 + growth)
      expect(getFairPrice(kind, there, price, 0.13, OPTION_DAYS / 2, growth)).toBeCloseTo(getFairPrice(kind, there, price, 0.13, OPTION_DAYS / 2, 0))
    }
  }
})

test('the money goes from the firm to the seller and back, within all limits, and a save keeps it', () => {
  let state = create(3)
  let bought = 0
  let most = 0
  for (let day = 0; day < 400; day++) {
    const cash = state.accounts.firm.cash
    const { premiums = 0, payouts = 0 } = state.options?.seller ?? {}
    const before = getContracts(state).length
    const trades = state.desk.trades
    state = runDays(state, 1)
    const seller = state.options!.seller
    const news = state.desk.trades.slice(0, state.desk.trades.findIndex((trade) => trade === trades[0]))
    // A day on which nothing but calls and puts was traded shows the flow alone. Wages are zero here.
    if (news.length > 0 && news.every(({ option }) => option) && state.accounts.firm.stats.totalDividends === 0) {
      const flow = seller.payouts - payouts - (seller.premiums - premiums)
      expect(Math.abs(state.accounts.firm.cash - cash - flow)).toBeLessThan(Math.max(5, 0.05 * (seller.premiums - premiums + seller.payouts - payouts)) + 60)
    }
    bought += Math.max(0, getContracts(state).length - before)
    const worth = getAccountWorth(state, state.accounts.firm)
    const paid = getContracts(state).reduce((sum, { premium }) => sum + premium, 0)
    most = Math.max(most, paid / worth)
    for (const contract of getContracts(state)) {
      expect(contract.accountId).toBe(FIRM_ID)
      expect(contract.endsTick).toBeGreaterThan(state.tick)
      expect(getContractWorth(state, contract)).toBeLessThanOrEqual(contract.units * contract.strike * OPTION_MOST_PAID)
    }
    expect(state.accounts.firm.cash).toBeGreaterThanOrEqual(0)
  }
  expect(bought).toBeGreaterThan(2)
  // A little more than the limit is possible once the firm is worth less.
  expect(most).toBeLessThan(OPTION_LIMITS.firm * 1.3)
  expect(findBrokenNumbers(state)).toEqual([])
  expect(reload(state)?.options).toEqual(state.options)
})

test('a save from before has none, and a broken contract gives its money back', () => {
  const state = create(1)
  const { options: _options, ...old } = JSON.parse(JSON.stringify(state)) as Record<string, unknown>
  expect(migrateSave(old)?.options).toEqual({ contracts: [], nextId: 1, seller: { premiums: 0, payouts: 0 } })
  const broken = { ...old, options: { contracts: [{ kind: 'straddle', traderId: 'x', accountId: FIRM_ID, assetId: 'gone', premium: 500 }] } }
  expect(migrateSave(broken)?.accounts.firm.cash).toBeCloseTo(state.accounts.firm.cash + 500)
})

test('only options traders with the money of the firm, and only while it is on', () => {
  const state = create(1)
  const trader = state.staff[0]!
  expect(mayTradeOptions(state, trader)).toBe(true)
  expect(mayTradeOptions(state, { ...trader, archetypeId: 'junior-trader' })).toBe(false)
  expect(mayTradeOptions(state, { ...trader, accountId: 'client-1' })).toBe(false)
  expect(mayTradeOptions({ ...state, options: null }, trader)).toBe(false)
  setSwitchedOff(['feature:options'])
  expect(mayTradeOptions(state, trader)).toBe(false)
})

test('a stock that leaves the market ends its contracts, also without the trader', () => {
  const start = create(1)
  const [assetId, asset] = Object.entries(start.assets)[0]!
  const contract = { id: 1, kind: 'put' as const, traderId: 'gone', accountId: FIRM_ID, assetId, strike: asset.price, units: 10, premium: 50, costs: 0, swing: 0.2, growth: 0, openedTick: 0, endsTick: 9_999, research: null }
  const state: GameState = { ...start, options: { contracts: [contract], nextId: 2, seller: { premiums: 50, payouts: 0 } } }
  const after = settleOptionsOn(state, assetId, () => 0)
  expect(getContracts(after)).toEqual([])
  expect(after.accounts.firm.cash - state.accounts.firm.cash).toBeCloseTo(10 * asset.price * OPTION_MOST_PAID)
})
