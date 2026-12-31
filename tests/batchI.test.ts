import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { INTEL } from '../src/data/catalystIntel'
import { ALLOCATION, MANDATES } from '../src/data/mandates'
import { SQUEEZE } from '../src/data/shorting'
import { setMandate } from '../src/engine/actions/firm'
import { FIRM_ID } from '../src/engine/accounts'
import { getIntel } from '../src/engine/catalystIntel'
import { closeContract, openContract } from '../src/engine/desk/optionOrders'
import { getAllocationPriority, getMandateDoubt, getOfferedMandates } from '../src/engine/mandates'
import { getMarket } from '../src/engine/listings'
import { overflowStatCurve } from '../src/engine/mastery'
import { migrateSave } from '../src/engine/save'
import { chargeBorrow, getBorrowShare, getHedgeRoom, isSqueeze } from '../src/engine/shorting'
import { previewHonour, previewItem } from '../src/engine/stats'
import { getPossibleItems } from '../src/engine/items'
import { HONOURS_BY_ID } from '../src/data/honours'
import { setSwitchedOff } from '../src/engine/switches'
import { getFloat } from '../src/engine/supply'
import type { GameState, StockDefinition } from '../src/types/game'

afterEach(() => setSwitchedOff())

const trader = { ...createTestPerson('trader', 75), archetypeId: 'options-trader', level: 30 }
const analyst = createTestPerson('analyst', 90)
const create = (): GameState => withStaff(createGame(3, 200_000), trader, analyst)
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))
const stockOf = (state: GameState): StockDefinition => getMarket(state).stocks[0]!
const cashOf = (state: GameState) => state.accounts[FIRM_ID]!.cash

const withPut = (state: GameState): GameState => {
  const def = stockOf(state)
  const price = state.assets[def.id]!.price
  return openContract(state, trader, { kind: 'open', def, option: 'put', strike: price, units: 100, premium: 500, swing: 0.3, growth: 0, research: null }, 'hunch')
}

test('a put pays for borrowed shares once a day, from the firm only, and the trade says so', () => {
  const opened = withPut(create())
  const later = { ...opened, tick: (Math.floor(opened.tick / TICKS_PER_DAY) + 1) * TICKS_PER_DAY }
  const charged = chargeBorrow(later, 1)
  const contract = charged.options!.contracts[0]!
  expect(contract.borrowPaid).toBeGreaterThan(0)
  expect(cashOf(later) - cashOf(charged)).toBeCloseTo(contract.borrowPaid!)
  expect(charged.options!.seller.borrow).toBeCloseTo(contract.borrowPaid!)
  expect(chargeBorrow({ ...charged, tick: charged.tick + 1 }, 1).options).toBe(charged.options)
  expect(reload(charged)?.options).toEqual(charged.options)
  const closed = closeContract(charged, contract, 0, 'expired')
  expect(closed.desk.trades[0]!.borrowCost).toBeCloseTo(contract.borrowPaid!)
  expect(reload(closed)?.desk.trades[0]?.borrowCost).toBeCloseTo(contract.borrowPaid!)
  setSwitchedOff(['feature:shortBorrow'])
  expect(chargeBorrow(later, 1)).toBe(later)
})

test('a crowded stock that rises is a squeeze, and weaker traders take smaller bets against a crowd', () => {
  const state = create()
  const def = stockOf(state)
  const held = getFloat(def) * 0.25
  const firm = state.accounts[FIRM_ID]!
  const crowded: GameState = { ...state, accounts: { ...state.accounts, [FIRM_ID]: { ...firm, holdings: { [def.id]: { shares: held, costBasis: 1 } } } } }
  const asset = crowded.assets[def.id]!
  const rising = { ...crowded, assets: { ...crowded.assets, [def.id]: { ...asset, price: asset.price * Math.exp(SQUEEZE.rise * 2), history: [asset.price, asset.price] } } }
  expect(isSqueeze(crowded, def)).toBe(false)
  expect(isSqueeze(rising, def)).toBe(true)
  expect(getBorrowShare(rising, def)).toBeGreaterThan(getBorrowShare(state, def))
  expect(getHedgeRoom(rising, def, 20)).toBeLessThan(getHedgeRoom(rising, def, 90))
  expect(getHedgeRoom(state, def, 20)).toBe(1)
})

test('a better analyst is surer, more so about their own sector, and nobody without one', () => {
  const def = stockOf(create())
  const sure = (skill: number, sector?: string) => {
    const person = { ...createTestPerson('analyst', skill), ...(sector && { assignment: { scope: 'sector' as const, sector } }) }
    return getIntel(withStaff(createGame(3, 1_000), person), FIRM_ID)(def)
  }
  expect(sure(30)).toBeLessThan(sure(90))
  expect(sure(70, def.sector)).toBeGreaterThan(sure(70))
  expect(sure(99)).toBeLessThanOrEqual(INTEL.most)
  expect(getIntel(createGame(3, 1_000), FIRM_ID)(def)).toBe(0)
})

test('charters open with level and reputation, and only the desk of the firm follows them', () => {
  const fresh = create()
  expect(getOfferedMandates(fresh)).toEqual([])
  expect(setMandate(fresh, 'income-carry').ok).toBe(false)
  const known: GameState = {
    ...fresh,
    firmPath: { ...fresh.firmPath, milestones: ['nothing'] },
    staff: fresh.staff.map((member) => ({ ...member, level: 120 })),
  }
  expect(getAllocationPriority(known)).toBeGreaterThan(getAllocationPriority(fresh))
  expect(getAllocationPriority(known)).toBeLessThan(1)
  const def = { ...stockOf(fresh), dividendYieldAnnual: 0.2 }
  const chosen = { ...fresh, mandate: 'income-carry' }
  expect(getMandateDoubt(chosen, trader, def)).toBeLessThan(0)
  expect(getMandateDoubt(chosen, { ...trader, accountId: 'other' }, def)).toBe(0)
  expect(reload(chosen)?.mandate).toBe('income-carry')
  expect(reload({ ...fresh, mandate: 'gone' })?.mandate).toBeUndefined()
  const listed: GameState = { ...known, journal: [{ tick: known.tick, kind: 'listed', subjectId: def.id, label: 'new', targetId: null }] }
  expect(getMandateDoubt(listed, trader, def)).toBeCloseTo(-ALLOCATION.weight * getAllocationPriority(listed))
  expect(new Set(MANDATES.map(({ id }) => id)).size).toBe(MANDATES.length)
})

test('pointing at an item or a title shows what really changes', () => {
  const state = create()
  expect(previewItem(state, trader.id, 'none')).toEqual([])
  expect(previewHonour(state, trader.id, 'none')).toEqual([])
  const holding = (change: Partial<typeof trader>): GameState => ({ ...state, staff: state.staff.map((member) => (member.id === trader.id ? { ...member, ...change } : member)) })
  const items = getPossibleItems('trader').map(({ id }) => previewItem(holding({ items: [id] }), trader.id, id))
  expect(items.some((changes) => changes.length > 0)).toBe(true)
  const titles = [...HONOURS_BY_ID.keys()].map((id) => previewHonour(holding({ perks: [id] }), trader.id, id))
  expect(titles.some((changes) => changes.length > 0)).toBe(true)
})

test('skill past 99 grows smoothly, ever more slowly and with an end', () => {
  const gains = [99, 100, 150, 200, 300].map(overflowStatCurve)
  expect(gains[1]! - gains[0]!).toBeLessThan(1)
  expect(gains).toEqual([...gains].sort((a, b) => a - b))
  expect(overflowStatCurve(10_000)).toBeLessThan(140)
})
