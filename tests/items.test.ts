import { expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { PERSONAL_ITEMS } from '../src/data/items'
import { hireStaff, toggleItem, type ActionResult } from '../src/engine/actions'
import { awardItems, getItemsInUse, getPossibleItems } from '../src/engine/items'
import { getNextSlotLevel } from '../src/engine/experience'
import { getSalary } from '../src/engine/person'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { DeskTrade, GameState, StaffMember } from '../src/types/game'
import { runDays } from './helpers'
import saveV4 from './save-v4.json'

const MINA = 'trader-mina-park'
const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const first = (state: GameState): StaffMember => {
  const [member] = state.staff
  if (!member) throw new Error('Nobody here')
  return member
}
const change = (state: GameState, changes: Partial<StaffMember>): GameState => ({
  ...state,
  staff: state.staff.map((member) => ({ ...member, ...changes })),
})
const start = (changes: Partial<StaffMember> = {}): GameState =>
  change({ ...unwrap(hireStaff(createInitialState(1), MINA)), tick: TICKS_PER_DAY }, changes)
const withRecord = (state: GameState, record: Partial<StaffMember['record']>): GameState =>
  change(state, { record: { ...first(state).record, ...record } })
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))

test('every item has a goal and a downside', () => {
  for (const { id, goal, modifiers, firmModifiers } of PERSONAL_ITEMS) {
    expect(goal, id).toBeGreaterThan(0)
    expect(Object.keys({ ...modifiers, ...firmModifiers }).length, id).toBeGreaterThan(1)
  }
})

test('an item comes from what happened, and is put to use at once', () => {
  expect(first(awardItems(start())).items).toEqual([])
  const rich = withRecord(start(), { grossAlpha: 30_000, tradingCosts: 1_000 })
  const earned = first(awardItems(rich))
  expect(earned.items).toEqual(['luxury-watch'])
  expect(getItemsInUse(earned)).toEqual(['luxury-watch'])
  expect(getSalary(earned)).toBeCloseTo(earned.salaryPerMinute * 1.3)
  // A later loss takes nothing back, and nobody earns the same thing twice.
  const later = first(awardItems(withRecord(change(rich, earned), { grossAlpha: -5_000 })))
  expect(later.items).toEqual(['luxury-watch'])
  expect(later.feats.profit).toBe(29_000)
})

test('only trades of the same day count, each by its own return', () => {
  const trade = (total: number, profit: number, tick = TICKS_PER_DAY): DeskTrade => ({
    tick,
    traderId: MINA,
    traderName: 'Mina',
    actionType: 'sell',
    assetId: 'nova',
    shares: 1,
    total,
    reason: '',
    profit,
  })
  const state = start()
  const trades = [trade(130, 30), trade(105, 5), trade(80, -20), trade(130, 30, 0)]
  const { feats } = first(awardItems({ ...state, desk: { ...state.desk, trades } }))
  expect(feats).toMatchObject({ bigWins: 1, bigLosses: 1 })
})

test('places come with the level, and the player picks what fills them', () => {
  const second = getNextSlotLevel('trader', 1) ?? 0
  const items = ['luxury-watch', 'fleece-vest', 'trading-jacket']
  let state = start({ level: second, items })
  for (const id of items.slice(0, 2)) state = unwrap(toggleItem(state, MINA, id))
  expect(toggleItem(state, MINA, 'trading-jacket').ok).toBe(false)
  state = unwrap(toggleItem(state, MINA, 'luxury-watch'))
  state = unwrap(toggleItem(state, MINA, 'trading-jacket'))
  expect(getItemsInUse(first(state))).toEqual(['fleece-vest', 'trading-jacket'])
  expect(toggleItem(state, MINA, 'red-notebook').ok).toBe(false)
})

test('a save keeps items and drops what does not fit', () => {
  const items = ['luxury-watch', 'fleece-vest']
  const good = start({ items, perks: ['luxury-watch'], feats: { closedTrades: 60 } })
  expect(first(reload(good)!)).toMatchObject({ items, perks: ['luxury-watch'], feats: { closedTrades: 60 } })
  const broken = start({ items: [...items, 'gone', 'press-pass'], perks: [...items, 'red-notebook'] })
  expect(first(reload(broken)!)).toMatchObject({ items, perks: ['luxury-watch'] })
  for (const member of migrateSave(saveV4)?.staff ?? []) expect(member.items).toEqual([])
})

test('people earn items while they work', () => {
  const state = runDays(start({ level: 5, mandate: { budgetShare: 1 } }), 252)
  const { feats, items } = first(state)
  expect(feats.closedTrades).toBe(first(state).record.closedTrades)
  for (const id of items) expect(getPossibleItems('trader').map((item) => item.id)).toContain(id)
})
