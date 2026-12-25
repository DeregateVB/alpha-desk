import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { DEAL_KEEP_DAYS, LARGE_DISCOUNT, TICKS_PER_DAY } from '../src/data/config'
import { sellStake, setDealShare } from '../src/engine/actions'
import { getAccountWorth } from '../src/engine/worth'
import { buyBlock, buyEarly } from '../src/engine/dealOrders'
import { getHaggling, getPurse, isPromised } from '../src/engine/deals'
import { runDeals } from '../src/engine/dealStage'
import { getDealsView, getDealTimeView } from '../src/engine/dealView'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { getInvestable } from '../src/engine/reserve'
import { migrateSave } from '../src/engine/save'
import { getBlockOffer, getEarlyCandidates, getEarlyPrice, weighBlock } from '../src/engine/sellers'
import { createInitialState } from '../src/engine/state'
import { getReportView } from '../src/engine/staffReportView'
import { goPublic } from '../src/engine/stockMarket'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember, StockDefinition } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const dealmaker = (setting = 0, change: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('dealmaker', 85), id: 'dm', name: 'dm', mandate: { budgetShare: 0.5, setting }, ...change,
})
const holding = (id: string) => dealmaker(0, { items: [id], perks: [id] })
const firm = (cash: number, ...staff: StaffMember[]): GameState => {
  const fresh = withStaff(createInitialState(1), ...staff)
  return { ...fresh, accounts: { ...fresh.accounts, firm: { ...fresh.accounts.firm, cash } } }
}
const stock = (state: GameState): StockDefinition => getMarket(state).stocks[0]!
const TERMS = { name: 'Block', sellerId: 'large', discount: 0.1 }
const later = (state: GameState, days: number): GameState => {
  const next = { ...state, tick: state.tick + days * TICKS_PER_DAY }
  return runDeals(next, 0, getModifiers(next))
}
const setPrice = (state: GameState, id: string, factor: number): GameState => ({
  ...state, assets: { ...state.assets, [id]: { ...state.assets[id]!, price: state.assets[id]!.price * factor } },
})

test('a dealmaker has money that nobody else may invest, and no more than they handle', () => {
  const [without, state] = [firm(20_000), firm(20_000, dealmaker())]
  const [all, left] = [getInvestable(without, without.accounts.firm), getInvestable(state, state.accounts.firm)]
  expect(left.forDeals).toBeGreaterThan(0)
  expect(left.cash + left.forDeals).toBeCloseTo(all.cash)
  const more = setDealShare(state, 'dm', 0.5)
  expect(more.ok && getInvestable(more.state, more.state.accounts.firm).forDeals).toBeGreaterThan(left.forDeals)
  const rich = firm(1e9, dealmaker())
  expect(getPurse(rich, 1e9)).toMatchObject({ limit: getPurse(rich, 1e9)!.handles })
  expect(setDealShare(state, 'dm', 2).ok).toBe(false)
  expect(setDealShare(firm(1, createTestPerson('trader', 50)), 'test-trader', 0.2).ok).toBe(false)
})

test('a block costs less than its price, stays for the promised time and is sold then', () => {
  const state = firm(50_000, dealmaker())
  const def = stock(state)
  const before = getAccountWorth(state, state.accounts.firm)
  const bought = buyBlock(state, state.staff[0]!, def, 10, TERMS, false)
  expect(getAccountWorth(bought, bought.accounts.firm) - before).toBeCloseTo(10 * state.assets[def.id]!.price * 0.1)
  expect(bought.assets[def.id]!.price).toBe(state.assets[def.id]!.price)
  expect(isPromised(bought, { traderId: 'dm', assetId: def.id })).toBe(true)
  const waiting = later(bought, DEAL_KEEP_DAYS - 1)
  expect(waiting.desk.positions).toHaveLength(1)
  const sold = later(waiting, 1)
  expect(sold.desk.positions).toEqual([])
  expect(sold.accounts.firm.holdings[def.id]).toBeUndefined()
  expect(sold.deals).toMatchObject({ held: [], done: 1 })
  expect(sold.deals.earned).toBeCloseTo(sold.accounts.firm.cash - 50_000)
  expect(sold.deals.earned).toBeGreaterThan(0)
  expect(getReportView(runDays(sold, 1), sold.staff[0]!)?.hits).toMatchObject({ right: 1, total: 1 })
})

test('a lucky coin gets them out before a loss grows, and without one they keep their word', () => {
  const state = firm(50_000, dealmaker())
  const def = stock(state)
  const [lucky, usual] = [true, false].map((isLucky) => later(setPrice(buyBlock(state, state.staff[0]!, def, 10, TERMS, isLucky), def.id, 0.7), 1))
  expect(lucky!.deals.held).toEqual([])
  expect(lucky!.desk.trades[0]?.reason).toBe('escaped')
  expect(usual!.deals.held).toHaveLength(1)
})

test('sellers have a real reason, and danger makes them go further down', () => {
  const state = firm(50_000, dealmaker())
  const def = stock(state)
  expect(getBlockOffer({ ...state, assets: { ...state.assets, [def.id]: { ...state.assets[def.id]!, history: [state.assets[def.id]!.price] } } }, def)).toMatchObject({ sellerId: 'large', discount: LARGE_DISCOUNT })
  const fallen = getBlockOffer(setPrice(state, def.id, 0.7), def)
  expect(fallen.sellerId).toBe('fallen')
  const losing = getBlockOffer({ ...state, companies: { ...state.companies, [def.id]: { ...state.companies[def.id]!, lossDays: 400 } } }, def)
  expect(losing).toMatchObject({ sellerId: 'losing' })
  expect(losing.discount).toBeGreaterThan(LARGE_DISCOUNT)
  const outlook = { expected: -0.5, best: null, worst: null, sudden: 0, parts: {}, glances: {}, told: {}, eased: {} }
  const trap = weighBlock(true, losing, 0, outlook, 0)
  expect(trap.value).toBeLessThan(0)
  expect(trap.temptation).toBeGreaterThan(0)
})

/** A game with a company that could go public. */
function withEarly(): { state: GameState; id: string } {
  let state = firm(50_000, dealmaker())
  for (let i = 0; i < 40 && getEarlyCandidates(state).length === 0; i++) {
    const [id, company] = Object.entries(state.companies).find(([key]) => !getMarket(state).byId.has(key) && state.companies[key]!.ownerId === null)!
    state = { ...state, companies: { ...state.companies, [id]: { ...company, revenueAnnual: 400_000_000, trust: 1, lossDays: 0 } } }
  }
  return { state, id: getEarlyCandidates(state)[0]! }
}

test('a part of a company turns into shares once it is on the stock market', () => {
  const { state, id } = withEarly()
  const bought = buyEarly(state, state.staff[0]!, id, getEarlyPrice(state, id), 2_000, { ...TERMS, sellerId: 'founder' })
  expect(bought.stakes).toMatchObject([{ companyId: id, paid: 2_000, foundBy: 'dm' }])
  const listed = goPublic(bought, id)
  if (!listed.ok) throw new Error(listed.error)
  const next = runDays({ ...listed.state, tick: 0 }, 1)
  expect(next.stakes).toEqual([])
  expect(next.deals.held).toMatchObject([{ kind: 'early', isListed: true, paid: 2_000 }])
  expect(next.desk.positions.filter(({ traderId }) => traderId === 'dm')).toMatchObject([{ assetId: id, costBasis: 2_000 }])
})

test('whoever sells the part by hand ends the deal', () => {
  const { state, id } = withEarly()
  const bought = buyEarly(state, state.staff[0]!, id, getEarlyPrice(state, id), 2_000, { ...TERMS, sellerId: 'founder' })
  const sold = sellStake(bought, id)
  expect(sold.ok && sold.state.deals).toMatchObject({ held: [], done: 1, results: [{ kind: 'early', paid: 2_000 }] })
})

test('items change how they work', () => {
  expect(getHaggling(holding('chess-clock'), 1)).toBeGreaterThan(getHaggling(dealmaker(), 1) * 1.4)
  expect(getHaggling(dealmaker(), 3)).toBeGreaterThan(getHaggling(dealmaker(), 1))
})

test('a game with a dealmaker makes deals, keeps them in a save, and the switch gives everything back', { tags: 'slow' }, () => {
  const state = runDays(firm(200_000, { ...dealmaker(), level: 30 }, createTestPerson('trader', 60)), 250)
  expect(state.deals.talks.length + state.deals.held.length + state.deals.done).toBeGreaterThan(0)
  expect(findBrokenNumbers(state)).toEqual([])
  expect(getDealsView(state).dealmaker?.name).toBe('dm')
  expect(getDealTimeView(state, state.staff[0]!)?.traders.length).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))!
  expect(loaded.deals).toEqual(state.deals)
  expect(loaded.attention).toEqual(state.attention)

  setSwitchedOff(['feature:dealmakers'])
  const bought = buyBlock(state, state.staff[0]!, stock(state), 5, TERMS, false)
  const off = runDeals({ ...bought, tick: 0 }, 0, getModifiers(bought))
  expect(off.deals).toMatchObject({ talks: [], held: [] })
  expect(off.desk.positions.some(({ traderId }) => traderId === 'dm')).toBe(false)
  expect(getInvestable(off, off.accounts.firm).forDeals).toBe(0)
})
