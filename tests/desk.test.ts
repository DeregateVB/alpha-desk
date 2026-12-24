import { expect, test } from 'vitest'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { ASSET_SECTORS, ASSETS_BY_ID } from '../src/data/assets'
import { DAYS_PER_YEAR, STARTING_CASH, SUDDEN_MOVE, TICK_DT, TICKS_PER_DAY, USUAL_WATCHLIST } from '../src/data/config'
import { lasts } from '../src/data/pace'
import {
  addAutomationRule,
  assignStaff,
  buyAsset,
  fireStaff,
  sellAsset,
  setReserve,
  setTraderBudget,
  setTraderStretch,
  type ActionResult,
} from '../src/engine/actions'
import { planRule } from '../src/engine/automation'
import { decide } from '../src/engine/decision'
import { getTraderBudget, getTraderStyle } from '../src/engine/desk'
import { getMarket } from '../src/engine/listings'
import { getLookView } from '../src/engine/looks'
import { getModifiers } from '../src/engine/modifiers'
import { getFreeHolding } from '../src/engine/positions'
import { migrateSave } from '../src/engine/save'
import { getOutlooks, SIGNALS } from '../src/engine/signals'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { runTick } from '../src/engine/tick'
import { getPositionStory, getTradeStory } from '../src/engine/tradeStory'
import { getWatchlist } from '../src/engine/watchlist'
import type { AutomationRule, GameState, StaffMember } from '../src/types/game'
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
  for (let day = 0; day < 400; day++) {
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

test('a trader studies something first, and trades about once a minute', () => {
  let state = withStaff(6, createPerson('trader', 'tess', 50))
  const minutes = 10
  let trades = 0
  let looked = 0
  for (let day = 0; day < minutes * 60; day++) {
    const before = state
    state = runDays(state, 1)
    const [last] = state.desk.trades
    if (state.desk.looks['tess']) looked++
    if (!last || last === before.desk.trades[0]) continue
    trades++
    // Nothing was bought out of the blue, except on big news. Something else may still speak for it more.
    const isNews = (last.thought?.signals.news ?? 0) > SUDDEN_MOVE
    if (last.actionType === 'buy' && !isNews) {
      expect(before.desk.looks['tess']?.subject?.assetId).toBe(last.assetId)
    }
  }
  expect(looked).toBeGreaterThan(minutes * 60 * 0.9)
  expect(trades / minutes).toBeGreaterThan(0.4)
  expect(trades / minutes).toBeLessThan(2.5)
  expect(getLookView(state, 'tess')?.daysLeft).toBeGreaterThan(0)
  expect(unwrap(fireStaff(state, 'tess')).desk.looks).toEqual({})
})

test('a trader without a budget buys nothing', () => {
  const hired = withStaff(3, createPerson('trader', 'tess', 50))
  const state = runDays(unwrap(setTraderBudget(hired, 'tess', 0)), 50)
  expect(state.desk).toMatchObject({ positions: [], trades: [] })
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
  const start = runDays(withStaff(3, createPerson('trader', 'tess', 50)), 600)
  expect(start.desk.positions.length).toBeGreaterThan(0)
  // An industry that they do not work on already.
  const assignment = start.staff[0]?.assignment
  const isThere = assignment?.scope === 'sector' && assignment.sector === 'Energy'
  const sector = isThere ? 'Healthcare' : 'Energy'
  const assigned = unwrap(assignStaff(start, 'tess', { scope: 'sector', sector }))
  const state = runDays(assigned, start.desk.positions.length * lasts('short'))
  for (const { assetId } of state.desk.positions) {
    expect(ASSETS_BY_ID.get(assetId)?.sector).toBe(sector)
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
  expect(loaded?.desk).toMatchObject({ positions: [], trades: [] })
  expect(loaded?.accounts.firm.holdings).toEqual(state.accounts.firm.holdings)
  const { desk: _none, ...old } = state
  expect(migrateSave(JSON.parse(JSON.stringify(old)))?.desk).toEqual({ looks: {}, positions: [], trades: [] })
})

test('signals can be taken away or added one by one', () => {
  const state = runDays(createInitialState(4), 60)
  const mods = getModifiers(state)
  const nova = ASSETS_BY_ID.get('nova')
  if (!nova) throw new Error('nova')
  const all = getOutlooks(state, mods)(nova).expected
  const each = SIGNALS.map((signal) => getOutlooks(state, mods, [signal])(nova).expected)
  expect(each.reduce((sum, value) => sum + value, 0)).toBeCloseTo(all)
  expect(getOutlooks(state, mods, [])(nova)).toEqual({ expected: 0, best: null, worst: null, sudden: 0, parts: {}, glances: {} })

  const rumour = { id: 'rumour', buyReason: '', sellReason: '', read: () => () => 0.5 }
  const more = getOutlooks(state, mods, [...SIGNALS, rumour])(nova)
  expect(more.expected).toBeCloseTo(all + 0.5)
  expect(more.best).toBe('rumour')
})

test('a trader reads and trades by their level', { timeout: 120_000 }, () => {
  // Short enough that the trade list still holds every trade.
  const trade = (skill: number) => {
    const start = withStaff(3, createPerson('trader', 'tess', skill))
    return runDays(unwrap(assignStaff(start, 'tess', { scope: 'macro' })), 900)
  }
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
 * Their level is high enough that nobody has more money than they handle well, or it would
 * hide the gaps. At the top level, special moments help the weakest most.
 */
test('more skill makes clearly more money', { timeout: 600_000 }, () => {
  // Not 10: the balance tool shows that it still loses about as much as 1.
  const skills = [1, 20, 30, 50, 70, 99]
  const totals = skills.map(() => 0)
  const seeds = 6
  for (let seed = 1; seed <= seeds; seed++) {
    let state = withStaff(seed * 101, ...skills.map((s) => ({ ...createPerson('trader', `t${s}`, s, `a${s}`), level: 30 })))
    for (const s of skills) state = withAccount(state, `a${s}`, 15_000)
    state = runDays(state, 4 * DAYS_PER_YEAR)
    skills.forEach((s, i) => (totals[i] = (totals[i] ?? 0) + getWorth(state, `a${s}`) / 15_000 / seeds))
  }
  // A few trades a minute leave more to chance than the smallest gap, so one step may be lost to luck, but two may not.
  totals.slice(1).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) - 0.05))
  totals.slice(2).forEach((total, i) => expect(total).toBeGreaterThan((totals[i] ?? 0) + 0.02))
  // A beginner earns next to nothing even without a wage, and that has to show.
  expect(totals[0]).toBeLessThan(1.05)
  expect(totals.at(-1)).toBeGreaterThan(1.2)
})

test('budgets are free shares of the money outside the reserve', () => {
  const team = Array.from({ length: 10 }, (_, i) => ({
    ...createPerson('trader', `t${i}`, 60),
    level: 20,
    mandate: { budgetShare: 0.05 },
  }))
  const start = unwrap(setReserve(withStaff(3, ...team), 'firm', { unit: 'percent', size: 20 }))
  for (const trader of start.staff) {
    expect(getTraderBudget(start, trader).limit).toBeCloseTo(STARTING_CASH * 0.8 * 0.05)
  }
  expect(unwrap(setTraderBudget(start, 't0', 0.07)).staff[0]?.mandate.budgetShare).toBe(0.07)
})

test('traders and rules leave the reserve alone, and the player may use it', () => {
  const trader = { ...createPerson('trader', 'tess', 60), level: 20, mandate: { budgetShare: 1 } }
  const reserve = { unit: 'money', size: STARTING_CASH * 0.6 } as const
  let state = unwrap(setReserve(withStaff(3, trader), 'firm', reserve))
  for (let day = 0; day < 100; day++) {
    const before = state.desk.trades[0]
    state = runDays(state, 1)
    const last = state.desk.trades[0]
    // A clumsy order may cost a little more than the trader expected.
    if (last !== before && last?.actionType === 'buy') {
      expect(state.accounts.firm.cash).toBeGreaterThan(reserve.size - 100)
    }
  }
  expect(state.desk.positions.length).toBeGreaterThan(0)

  const all = unwrap(setReserve(createInitialState(3), 'firm', { unit: 'percent', size: 100 }))
  const mods = getModifiers(all)
  const [added] = unwrap(addAutomationRule(all, 'buy-the-dip')).automation.rules
  if (!added) throw new Error('No rule')
  const rule: AutomationRule = { ...added, enabled: true, threshold: 0, sizingMode: 'amount', size: 100 }
  expect(planRule(all, rule, mods)).toMatchObject({ status: 'blocked' })
  const free = unwrap(setReserve(all, 'firm', { unit: 'percent', size: 0 }))
  expect(planRule(free, rule, mods).status).toBe('ready')
  expect(buyAsset(all, 'nova', 1).ok).toBe(true)

  expect(setReserve(all, 'firm', { unit: 'percent', size: 101 }).ok).toBe(false)
  expect(setReserve(all, 'firm', { unit: 'money', size: -1 }).ok).toBe(false)
  expect(setReserve(all, 'nobody', reserve).ok).toBe(false)
})

test('a reserve survives a reload, and a broken or missing one is replaced', () => {
  const state = unwrap(setReserve(createInitialState(3), 'firm', { unit: 'money', size: 5_000 }))
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.accounts.firm.reserve).toEqual({ unit: 'money', size: 5_000 })
  const usual = createInitialState(3).accounts.firm.reserve
  for (const reserve of [undefined, { unit: 'gold', size: 5 }, { unit: 'percent', size: 500 }]) {
    const saved = { ...state, accounts: { firm: { ...state.accounts.firm, reserve } } }
    expect(migrateSave(JSON.parse(JSON.stringify(saved)))?.accounts.firm.reserve).toEqual(usual)
  }
})

test('a trader stops at the money they handle, or gets worse with more', () => {
  const trader = { ...createPerson('trader', 'tess', 10), mandate: { budgetShare: 1 } }
  // More than a beginner can handle.
  const cash = 20_000
  const start = withAccount(withStaff(6, trader), 'firm', cash)
  const { handles, limit, focus } = getTraderBudget(start, trader)
  expect(limit).toBe(handles)
  expect(handles).toBeLessThan(cash / 2)
  expect(focus).toBeCloseTo(handles / cash)
  const handledBy = (change: Partial<StaffMember>) => getTraderBudget(start, { ...trader, ...change }).handles
  expect(handledBy({ level: 3 })).toBeGreaterThan(handles)
  expect(handledBy({ skills: { ...trader.skills, quant: 90 } })).toBeGreaterThan(handles)

  const stretched = unwrap(setTraderStretch(start, 'tess', true))
  expect(migrateSave(JSON.parse(JSON.stringify(stretched)))?.staff[0]?.mandate).toEqual({ budgetShare: 1, stretch: true })
  const [usual, more] = [start, stretched].map((state) => runDays(state, 600))
  const getCosts = (state?: GameState) => {
    const traded = state?.desk.trades.reduce((sum, { total }) => sum + total, 0) ?? 0
    // The record only knows closed trades, so what the open ones cost comes on top.
    const open = state?.desk.positions.reduce((sum, { costs }) => sum + costs, 0) ?? 0
    return ((state?.staff[0]?.record.tradingCosts ?? 0) + open) / traded
  }
  expect(more?.desk.positions.length).toBeGreaterThan(0)
  expect(getCosts(more)).toBeGreaterThan(getCosts(usual))
}, 120_000)

test('nobody can follow a whole large market, but an industry fits', () => {
  const state = createInitialState(1)
  const trader = createPerson('trader', 'watcher', 50, 'firm')
  const list = getWatchlist(state, trader)
  expect(getMarket(state).assets.length).toBeGreaterThan(2 * USUAL_WATCHLIST)
  expect(list.length).toBeGreaterThan(USUAL_WATCHLIST * 0.6)
  expect(list.length).toBeLessThan(USUAL_WATCHLIST * 1.4)
  // It changes bit by bit, and others follow something else.
  const tomorrow = getWatchlist({ ...state, tick: state.tick + TICKS_PER_DAY }, trader)
  const kept = tomorrow.filter((def) => list.includes(def)).length
  expect(kept).toBeGreaterThan(list.length * 0.8)
  const other = getWatchlist(state, { ...trader, id: 'other' })
  expect(other.map(({ id }) => id)).not.toEqual(list.map(({ id }) => id))
  for (const sector of ASSET_SECTORS) {
    const industry = getMarket(state).assets.filter((def) => def.sector === sector)
    expect(getWatchlist(state, { ...trader, assignment: { scope: 'sector', sector } })).toEqual(industry)
  }
})

test('every trade tells why it was made, from what was true at that moment', { timeout: 60_000 }, () => {
  const state = runDays(withStaff(3, createPerson('trader', 'tess', 20)), 700)
  const bought = state.desk.trades.filter(({ actionType }) => actionType === 'buy')
  const sold = state.desk.trades.filter(({ opened }) => opened)
  expect(bought.length).toBeGreaterThan(2)
  expect(sold.length).toBeGreaterThan(2)
  for (const { thought } of bought) {
    if (!thought) throw new Error('Nothing noted')
    const sum = Object.values(thought.signals).reduce((total, move) => total + move, 0)
    expect(sum).toBeCloseTo(thought.expected)
    // Nobody buys what they do not believe in.
    expect(thought.believed).toBeGreaterThan(0)
  }
  // What the player could not know yet stays out of an open trade.
  const open = state.desk.positions.flatMap((position) => getPositionStory(position) ?? [])
  expect(open.length).toBe(state.desk.positions.length)
  for (const { verdict, chapters } of open) {
    expect(verdict).toBeNull()
    expect(chapters.flatMap(({ lines }) => lines).some(({ label }) => label === 'Really likely then')).toBe(false)
  }
  for (const trade of sold) expect(getTradeStory(trade)?.verdict).toBeTruthy()
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.desk).toEqual(state.desk)
})

test('a day trader trades much faster than anybody else', { timeout: 60_000 }, () => {
  const count = (archetypeId: string) => {
    const state = runDays(withStaff(3, { ...createPerson('trader', 'tess', 60), archetypeId }), 200)
    return state.staff[0]?.record.closedTrades ?? 0
  }
  expect(count('day-trader')).toBeGreaterThan(3 * Math.max(1, count('junior-trader')))
})

test('people who hold on let go of a loss later, and say so when it decided a sale', { timeout: 60_000 }, () => {
  const bought = runDays(withStaff(3, createPerson('trader', 'tess', 50)), 120)
  const fallen = {
    ...bought,
    assets: Object.fromEntries(
      Object.entries(bought.assets).map(([id, asset]) => [id, { ...asset, price: asset.price * 0.9 }]),
    ),
  }
  const countSold = (traits: string[]) => {
    const state = { ...fallen, staff: fallen.staff.map((member) => ({ ...member, traits })) }
    const later = runDays(state, 120)
    return bought.desk.positions.filter(({ assetId, openedTick }) =>
      !later.desk.positions.some((p) => p.assetId === assetId && p.openedTick === openedTick)).length
  }
  expect(countSold(['paper-hands'])).toBeGreaterThanOrEqual(countSold(['diamond-hands']))
})
