import { hireModel } from '../balance/grades'
import { describe, expect, test } from 'vitest'
import { createTestFactory } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { PERSONAL_ITEMS } from '../src/data/items'
import { getGradeId } from '../src/engine/candidates'
import { KEY_GRADES } from '../src/data/keyPeople'
import { RARITIES } from '../src/data/rarities'
import { ROLES } from '../src/data/roles'
import { SKILL_TREES } from '../src/data/skillTrees'
import { toggleItem, toggleKeyItem, type ActionResult } from '../src/engine/actions'
import { hireKeyPerson } from '../balance/grades'
import { getMainCompany } from '../src/engine/factory'
import {
  changeKeyPerson,
  getFactoryModifiers,
  getKeyPersonIn,
  MANAGER_SLOT,
} from '../src/engine/keyPeople'
import { getDutyHolder } from '../src/engine/plants'
import { awardItems, getItemsInUse, getPossibleItems } from '../src/engine/items'
import { getNextSlotLevel } from '../src/engine/experience'
import { getSalary } from '../src/engine/person'
import { migrateSave } from '../src/engine/save'
import { previewKeyItem } from '../src/engine/companyStats'
import { createInitialState } from '../src/engine/state'
import type { AccountState, DeskTrade, FactoryState, GameState, KeyPerson, StaffMember } from '../src/types/game'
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
  change({ ...unwrap(hireModel(createInitialState(1), MINA)), tick: TICKS_PER_DAY }, changes)
const withRecord = (state: GameState, record: Partial<StaffMember['record']>): GameState =>
  change(state, { record: { ...first(state).record, ...record } })
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))

test('every item has a goal and does something', () => {
  for (const { id, goal, modifiers, firmModifiers, factoryModifiers, ability, parts = [] } of PERSONAL_ITEMS) {
    expect(goal, id).toBeGreaterThan(0)
    const effects = Object.keys({ ...modifiers, ...firmModifiers, ...factoryModifiers })
    expect(effects.length + (ability ? 1 : 0) + parts.length, id).toBeGreaterThan(0)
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

test('people earn items while they work', { tags: 'slow' }, () => {
  const state = runDays(start({ level: 5, mandate: { budgetShare: 1 } }), 252)
  const { feats, items } = first(state)
  expect(feats.closedTrades).toBe(first(state).record.closedTrades)
  for (const id of items) expect(getPossibleItems('trader').map((item) => item.id)).toContain(id)
})

test('no item changes a number by more than its rarity allows, and its owners exist', () => {
  const jobs = [...Object.keys(ROLES), ...Object.keys(SKILL_TREES)]
  for (const { id, rarity, roles = [], modifiers, firmModifiers, factoryModifiers, parts = [] } of PERSONAL_ITEMS) {
    const { mostChange } = RARITIES[rarity]
    for (const effects of [{ ...modifiers, ...firmModifiers, ...factoryModifiers }, ...parts.map((part) => part.modifiers ?? {})]) {
      for (const [, change] of Object.entries(effects).filter(([key]) => key !== 'moraleOffset')) expect(Math.abs(change - 1), id).toBeLessThanOrEqual(mostChange + 1e-9)
    }
    for (const role of roles) expect(jobs, id).toContain(role)
  }
})

test('there is only one of a unique item', () => {
  const veteran = { level: 20, feats: { closedTrades: 1_500 } }
  const one = withRecord(start(veteran), { closedTrades: 1_500 })
  const twin = { ...first(one), id: 'twin' }
  const { staff } = awardItems({ ...one, staff: [...one.staff, twin] })
  expect(staff.map(({ items }) => items.includes('second-phone'))).toEqual([true, false])
  // Once it is gone with its owner, someone else can get it.
  const later = awardItems({ ...one, staff: staff.slice(1) })
  expect(first(later).items).toContain('second-phone')
})

describe('in the factory', () => {
  const hired = {
    ...createTestFactory(1, {
      industryId: 'car-parts',
      lines: 4,
      tierId: 'workshop',
      managerId: 'manager-raul',
      budget: 0,
    }),
    tick: TICKS_PER_DAY,
  }
  const getManager = (state: GameState): KeyPerson => {
    const person = getKeyPersonIn(getFactory(state), MANAGER_SLOT)
    if (!person) throw new Error('No manager')
    return person
  }
  const getFactory = (state: GameState): FactoryState => {
    const factory = getMainCompany(state)?.company.factory
    if (!factory) throw new Error('No factory')
    return factory
  }
  const changeManager = (state: GameState, changes: Partial<KeyPerson>): GameState => {
    const main = getMainCompany(state)
    if (!main) throw new Error('No company')
    const factory = changeKeyPerson(getFactory(state), MANAGER_SLOT, (person) => ({ ...person, ...changes }))
    return { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
  }

  test('people earn items, use them, and keep them in a save', () => {
    const earned = awardItems(changeManager(hired, { feats: { deliveryDays: 300 } }))
    expect(getManager(earned).items).toEqual(['brass-whistle'])
    expect(getFactoryModifiers(getFactory(earned)).siteUpkeepMult).toBeGreaterThan(
      getFactoryModifiers(getFactory(hired)).siteUpkeepMult,
    )
    const loaded = reload(earned)
    expect(loaded && getManager(loaded)).toEqual(getManager(earned))
    const away = unwrap(toggleKeyItem(earned, MANAGER_SLOT, 'brass-whistle'))
    expect(getItemsInUse(getManager(away))).toEqual([])
    expect(toggleKeyItem(earned, MANAGER_SLOT, 'team-photo').ok).toBe(false)
  })

  test('an earned item of a factory person shows what using it or putting it away changes', () => {
    const earned = awardItems(changeManager(hired, { feats: { deliveryDays: 300 } }))
    const inUse = previewKeyItem(earned, MANAGER_SLOT, 'brass-whistle')
    expect(inUse.length).toBeGreaterThan(0)
    const stored = unwrap(toggleKeyItem(earned, MANAGER_SLOT, 'brass-whistle'))
    expect(previewKeyItem(stored, MANAGER_SLOT, 'brass-whistle').length).toBeGreaterThan(0)
    expect(previewKeyItem(earned, MANAGER_SLOT, 'team-photo')).toEqual([])
  })

  test('the team photo lets the best of the team step in', () => {
    const [candidate] = KEY_GRADES.floor?.slice(-1) ?? []
    if (!candidate) throw new Error('Nobody for the floor')
    const id = getMainCompany(hired)?.id ?? ''
    const account = { ...hired.accounts[id], cash: 1e7 } as AccountState
    const rich = { ...hired, accounts: { ...hired.accounts, [id]: account } }
    const withFloor = unwrap(hireKeyPerson(rich, 'floor', candidate.id))
    const getHiring = (state: GameState) => {
      const factory = getFactory(state)
      const [site] = factory.sites
      return site && getDutyHolder(factory, site, 'hiring')?.person.id
    }
    expect(getHiring(withFloor)).toBe(getManager(withFloor).id)
    const helped = changeManager(withFloor, { items: ['team-photo'], perks: ['team-photo'] })
    expect(getGradeId(getHiring(helped) ?? '')).toBe(candidate.id)
  })
})
