import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { RISK_CHECKED_SHARE, TICKS_PER_DAY } from '../src/data/config'
import { REGIMES } from '../src/data/regimes'
import { giveAdvice } from '../src/engine/adviceStage'
import { checkOrder, getOfficerSkill, getRiskOfficer, isStopped } from '../src/engine/riskOffice'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import { getCheckChance, getWatchAttention, getWatchLessons } from '../src/engine/watching'
import { watchTraders } from '../src/engine/watchingStage'
import { getWatchedByView, getWatchingView } from '../src/engine/watchingView'
import type { GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const trader = (id: string, skill: number): StaffMember => ({ ...createTestPerson('trader', skill), id, name: id })
const officer = (setting = 0, change: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('riskOfficer', 80), id: 'guard', name: 'guard', mandate: { budgetShare: 0.5, setting }, ...change,
})

/** Only the officer thinks, day after day. */
function think(state: GameState, days = 150): GameState {
  for (let i = 0; i < days; i++) state = watchTraders({ ...state, tick: state.tick - (state.tick % TICKS_PER_DAY) + TICKS_PER_DAY })
  return state
}
const units = (state: GameState, id: string) => state.attention.people.guard?.parts[id]?.units ?? 0
const find = (state: GameState, id: string) => state.staff.find((member) => member.id === id)!
const office = (...staff: StaffMember[]) => withStaff(createInitialState(1), ...staff)

test('an officer watches weak traders and trusts great ones, unless they are strict', () => {
  const team = [trader('weak', 15), trader('great', 90)]
  const usual = think(office(...team, officer()))
  expect(units(usual, 'weak')).toBeGreaterThan(0)
  expect(units(usual, 'great')).toBe(0)
  const strict = think(office(...team, officer(1)))
  expect(units(strict, 'great')).toBeGreaterThan(0)
  expect(units(strict, 'great') + units(strict, 'weak')).toBeLessThanOrEqual(getWatchAttention(find(strict, 'guard')))

  const masters = think(office(trader('great', 90), trader('best', 95), officer()))
  expect(getWatchingView(masters, find(masters, 'guard'))?.free).toBe(getWatchAttention(find(masters, 'guard')))
  expect(getCheckChance(masters, find(masters, 'guard'), 'best')).toBe(0)
})

test('whoever is watched is checked more and learns from it, and the card says so', () => {
  const state = think(office(trader('weak', 15), trader('great', 90), officer()))
  expect(getCheckChance(state, find(state, 'guard'), 'weak')).toBeGreaterThan(RISK_CHECKED_SHARE)
  expect(getWatchLessons(state, find(state, 'weak'))).toBeGreaterThan(1)
  expect(getWatchLessons(state, find(state, 'great'))).toBe(1)
  expect(getWatchedByView(state, find(state, 'weak'))?.officer).toBe('guard')
  expect(getWatchedByView(state, find(state, 'great'))).toBeNull()
})

test('a strict officer refuses more than a loose one', () => {
  const refuse = (setting: number) => {
    let state = office(officer(setting))
    for (let i = 0; i < 300; i++) state = checkOrder(state, 'firm', 0, 1_000).state
    return state.risk.refused.guard ?? 0
  }
  expect(refuse(1)).toBeGreaterThan(refuse(0))
  expect(refuse(0)).toBeGreaterThan(refuse(-1))
})

test('a red stamp counts for the whole room, and some are better in a crisis', () => {
  const refuse = (items: string[]) => {
    let state = office(officer(0, { items, perks: items }))
    const [assetId] = Object.keys(state.assets)
    for (let i = 0; i < 40; i++) state = checkOrder(state, 'firm', -400, 1_000, { assetId: assetId!, side: -1, costs: 0 }).state
    return isStopped(state, 'firm', assetId!)
  }
  expect(refuse([])).toBe(false)
  expect(refuse(['red-stamp'])).toBe(true)

  const state = office({ ...officer(), traits: ['calm-in-the-storm'], skills: createTestPerson('riskOfficer', 40).skills })
  const falling = REGIMES.find(({ tone }) => tone === 'down')!
  const rising = REGIMES.find(({ tone }) => tone !== 'down')!
  const skillIn = (regimeId: string) => getOfficerSkill({ ...state, macro: { ...state.macro, regimeId } as GameState['macro'] }, getRiskOfficer(state, 'firm')!)
  expect(skillIn(falling.id)).toBeGreaterThan(skillIn(rising.id) * 1.2)
})

test('with the switch off everyone is checked alike', () => {
  const state = think(office(trader('weak', 15), trader('great', 90), officer()))
  setSwitchedOff(['feature:riskAttention'])
  expect(getCheckChance(state, find(state, 'guard'), 'great')).toBe(RISK_CHECKED_SHARE)
  expect(getWatchingView(state, find(state, 'guard'))).toBeNull()
})

test('an analyst does not take the plan of the officer away, and a save keeps both', () => {
  const start = office(trader('weak', 15), trader('fair', 40), officer(), { ...createTestPerson('analyst', 50), id: 'ana' })
  const both = giveAdvice(think(start))
  expect(Object.keys(both.attention.people).sort()).toEqual(['ana', 'guard'])
  const state = runDays(start, 100)
  expect(findBrokenNumbers(state)).toEqual([])
  expect(migrateSave(JSON.parse(JSON.stringify(state)))!.attention).toEqual(state.attention)
})
