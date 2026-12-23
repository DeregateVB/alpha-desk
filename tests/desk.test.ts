import { expect, test } from 'vitest'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { ASSETS_BY_ID } from '../src/data/assets'
import { TICK_DT } from '../src/data/config'
import {
  assignStaff,
  buyAsset,
  fireStaff,
  sellAsset,
  setTraderBudget,
  type ActionResult,
} from '../src/engine/actions'
import { decide } from '../src/engine/decision'
import { getTraderBudget, getTraderStyle } from '../src/engine/desk'
import { getModifiers } from '../src/engine/modifiers'
import { getFreeHolding } from '../src/engine/positions'
import { migrateSave } from '../src/engine/save'
import { getOutlooks, SIGNALS } from '../src/engine/signals'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { runTick } from '../src/engine/tick'
import type { GameState, StaffMember } from '../src/types/game'
import { runDays, withAccount } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

/** Someone with the same level in every skill. */
function createPerson(role: 'trader' | 'analyst', id: string, skill: number, accountId = 'firm'): StaffMember {
  const candidate = STAFF_CANDIDATES.find((c) => c.role === role)
  if (!candidate) throw new Error(role)
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, skill]))
  return createStaffMember({ ...candidate, id, name: id, skills, salaryPerMinute: 0 }, accountId)
}

const withStaff = (seed: number, ...staff: StaffMember[]): GameState => ({
  ...createInitialState(seed),
  staff,
})

const getWorth = (state: GameState, accountId: string): number => {
  const account = state.accounts[accountId]
  const holdings = Object.entries(account?.holdings ?? {})
  return holdings.reduce(
    (sum, [id, { shares }]) => sum + shares * (state.assets[id]?.price ?? 0),
    account?.cash ?? 0,
  )
}

test('a trader buys and sells on their own, within their budget', () => {
  let state = withStaff(3, createPerson('trader', 'tess', 50))
  for (let day = 0; day < 200; day++) {
    state = runDays(state, 1)
    // A rise in price may lift what is invested, but never by a purchase.
    const { firm } = state.accounts
    expect(firm.cash).toBeGreaterThan(0)
    for (const { assetId, shares } of state.desk.positions) {
      expect(firm.holdings[assetId]?.shares).toBeGreaterThanOrEqual(shares)
    }
  }
  const kinds = new Set(state.desk.trades.map((trade) => trade.actionType))
  expect(kinds).toEqual(new Set(['buy', 'sell']))
  expect(state.staff[0]?.record.tradingCosts).toBeGreaterThan(0)
  const [trader] = state.staff
  expect(trader && getTraderBudget(state, trader).limit).toBeLessThan(getWorth(state, 'firm'))
})

test('a trader without a budget buys nothing', () => {
  const hired = withStaff(3, createPerson('trader', 'tess', 50))
  const state = runDays(unwrap(setTraderBudget(hired, 'tess', 0)), 50)
  expect(state.desk).toEqual({ positions: [], trades: [] })
  expect(setTraderBudget(hired, 'tess', 1.5).ok).toBe(false)
})

test('the player cannot sell the shares of a trader, and keeps them when the trader leaves', () => {
  let state = runDays(withStaff(3, createPerson('trader', 'tess', 50)), 20)
  const position = state.desk.positions[0]
  if (!position) throw new Error('Nothing bought')
  const { assetId } = position
  expect(sellAsset(state, assetId, 1).ok).toBe(false)

  state = unwrap(buyAsset(state, assetId, 2))
  expect(getFreeHolding(state, state.accounts.firm, assetId)?.shares).toBeCloseTo(2)
  const sold = unwrap(sellAsset(state, assetId, 'max'))
  expect(sold.accounts.firm.holdings[assetId]?.shares).toBeCloseTo(position.shares)
  expect(sold.accounts.firm.holdings[assetId]?.costBasis).toBeCloseTo(position.costBasis)

  const fired = unwrap(fireStaff(state, 'tess'))
  expect(fired.desk.positions).toEqual([])
  expect(unwrap(sellAsset(fired, assetId, 'max')).accounts.firm.holdings[assetId]).toBeUndefined()
})

test('a trader leaves the shares that a new assignment does not cover', () => {
  const start = runDays(withStaff(3, createPerson('trader', 'tess', 50)), 30)
  const assigned = unwrap(assignStaff(start, 'tess', { scope: 'sector', sector: 'Utilities' }))
  const state = runDays(assigned, start.desk.positions.length + 1)
  for (const { assetId } of state.desk.positions) {
    expect(ASSETS_BY_ID.get(assetId)?.sector).toBe('Utilities')
  }
  expect(state.desk.trades.some((trade) => trade.reason === 'reassigned')).toBe(true)
})

test('open trades survive a reload, and broken ones go to the player', () => {
  const traded = runDays(
    withStaff(5, createPerson('trader', 'tess', 60), createPerson('analyst', 'ana', 80)),
    60,
  )
  // An order moves its stock at once, and funds follow with the next tick.
  const state = runTick(traded, TICK_DT)
  expect(state.desk.positions.some((position) => position.research?.analystId === 'ana')).toBe(true)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))).toEqual(state)

  const [first] = state.desk.positions
  if (!first) throw new Error('Nothing bought')
  const broken = [{ ...first, shares: 1e9 }, { ...first, traderId: 'nobody' }, 'nonsense']
  const saved = { ...state, desk: { positions: broken, trades: null } }
  const loaded = migrateSave(JSON.parse(JSON.stringify(saved)))
  expect(loaded?.desk).toEqual({ positions: [], trades: [] })
  expect(loaded?.accounts.firm.holdings).toEqual(state.accounts.firm.holdings)
  const { desk: _none, ...old } = state
  expect(migrateSave(JSON.parse(JSON.stringify(old)))?.desk).toEqual({ positions: [], trades: [] })
})

test('signals can be taken away or added one by one', () => {
  const state = runDays(createInitialState(4), 60)
  const mods = getModifiers(state)
  const nova = ASSETS_BY_ID.get('nova')
  if (!nova) throw new Error('nova')
  const all = getOutlooks(state, mods)(nova).expected
  const each = SIGNALS.map((signal) => getOutlooks(state, mods, [signal])(nova).expected)
  expect(each.reduce((sum, value) => sum + value, 0)).toBeCloseTo(all)
  expect(getOutlooks(state, mods, [])(nova)).toEqual({ expected: 0, best: null, worst: null })

  const rumour = { id: 'rumour', buyReason: '', sellReason: '', read: () => () => 0.5 }
  const more = getOutlooks(state, mods, [...SIGNALS, rumour])(nova)
  expect(more.expected).toBeCloseTo(all + 0.5)
  expect(more.best).toBe('rumour')
})

test('a trader reads and trades by their level', () => {
  // Short enough that the trade list still holds every trade.
  const trade = (skill: number) => runDays(withStaff(3, createPerson('trader', 'tess', skill)), 35)
  const [low, high] = [trade(5), trade(95)]
  const read = (state: GameState) => {
    const [trader] = state.staff
    if (!trader) throw new Error('Nobody')
    const { closedTrades, goodTrades, tradingCosts } = trader.record
    expect(closedTrades).toBe(state.desk.trades.filter((t) => t.actionType === 'sell').length)
    expect(goodTrades).toBe(state.desk.trades.filter((t) => (t.profit ?? 0) > 0).length)
    const traded = state.desk.trades.reduce((sum, { total }) => sum + total, 0)
    return { style: getTraderStyle(trader).name, costShare: tradingCosts / traded }
  }
  expect(read(low).style).not.toBe(read(high).style)
  expect(read(low).costShare).toBeGreaterThan(read(high).costShare * 2)
})

test('skill sees through a temptation', () => {
  const countFooled = (skill: number) => {
    let rngState = 1
    let fooled = 0
    for (let i = 0; i < 4_000; i++) {
      const decision = decide(rngState, [{ choice: 'bait', value: -10, scale: 10, temptation: 40 }], skill)
      rngState = decision.rngState
      if (decision.picked) fooled++
    }
    // Of those who noticed it.
    return fooled / 4_000
  }
  expect(countFooled(1)).toBeGreaterThan(0.1)
  expect(countFooled(99)).toBe(0)
})

/**
 * Everyone trades in the same markets with the same money, for two years each.
 * The gaps are what a player feels, so a change that closes one should fail.
 */
test('more skill makes clearly more money', { timeout: 180_000 }, () => {
  const skills = [1, 10, 20, 30, 50, 70, 99]
  const totals = skills.map(() => 0)
  const seeds = 8
  for (let seed = 1; seed <= seeds; seed++) {
    let state = withStaff(seed * 101, ...skills.map((s) => createPerson('trader', `t${s}`, s, `a${s}`)))
    for (const s of skills) state = withAccount(state, `a${s}`, 15_000)
    state = runDays(state, 504)
    skills.forEach((s, i) => (totals[i] = (totals[i] ?? 0) + getWorth(state, `a${s}`) / 15_000 / seeds))
  }
  // Over 40 games each level is 0.06 to 0.25 ahead of the one below. Eight games leave
  // some chance, so one step may look small, but two steps may not.
  totals.slice(1).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) + 0.02))
  totals.slice(2).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) + 0.08))
  // A beginner costs money, and that has to show.
  expect(totals[0]).toBeLessThan(0.95)
})
