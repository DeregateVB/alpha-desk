import { expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { assignStaff, suggestFocus, type ActionResult } from '../src/engine/actions'
import { chooseFocus } from '../src/engine/focus'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffAssignment, StaffMember } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const model = STAFF_CANDIDATES.find(({ role }) => role === 'trader')
const officer = STAFF_CANDIDATES.find(({ role }) => role === 'riskOfficer')
if (!model || !officer) throw new Error('Nobody to test with')

const createTrader = (skill: number): StaffMember => ({
  ...createStaffMember(model),
  skills: Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill])),
})
const withTrader = (seed: number, skill: number): GameState => ({
  ...createInitialState(seed),
  staff: [createTrader(skill)],
})
const SEEDS = Array.from({ length: 120 }, (_, i) => i + 1)
const market: StaffAssignment = { scope: 'macro' }
const energy: StaffAssignment = { scope: 'sector', sector: 'Energy' }

/** How many of many different traders work on it after their first day. */
const countPicks = (skill: number, focus: StaffAssignment, wish: StaffAssignment | null = null) =>
  SEEDS.filter((seed) => {
    const state = unwrap(suggestFocus(withTrader(seed, skill), model.id, wish))
    const picked = chooseFocus(state).staff[0]?.assignment
    return JSON.stringify(picked) === JSON.stringify(focus)
  }).length

test('someone who is good at everything mostly takes the whole market, and beginners get lost', () => {
  expect(countPicks(80, market)).toBeGreaterThan(countPicks(15, market) + 10)
})

test('a wish makes a choice more likely, but never certain', () => {
  const asked = countPicks(40, energy, energy)
  expect(asked).toBeGreaterThan(countPicks(40, energy) + 5)
  expect(asked).toBeLessThan(SEEDS.length)
})

test('only stocks that the desk knows come to mind, or one that the player asks for', () => {
  const nova: StaffAssignment = { scope: 'ticker', assetId: 'nova' }
  // Nobody has bought anything yet.
  const picks = SEEDS.map((seed) => chooseFocus(withTrader(seed, 5)).staff[0]?.assignment)
  expect(picks.some((pick) => pick?.scope === 'ticker')).toBe(false)
  expect(countPicks(5, nova, nova)).toBeGreaterThan(0)
})

test('people keep their focus for a while, and it never touches the luck of the market', () => {
  const start = withTrader(1, 40)
  const state = chooseFocus(start)
  expect(state.rngState).toBe(start.rngState)
  const later = chooseFocus({ ...state, tick: state.tick + 20 * TICKS_PER_DAY })
  expect(later.staff[0]?.assignment).toEqual(state.staff[0]?.assignment)
})

test('somebody who was put on one thing stays there', { tags: 'slow' }, () => {
  const state = runDays(unwrap(assignStaff(withTrader(1, 15), model.id, energy)), 150)
  expect(state.staff[0]?.assignment).toEqual(energy)
})

test('only people with a focus can be asked, and only for something that exists', () => {
  const state = { ...withTrader(1, 40), staff: [createTrader(40), createStaffMember(officer)] }
  expect(suggestFocus(state, officer.id, energy).ok).toBe(false)
  expect(suggestFocus(state, model.id, { scope: 'sector', sector: 'Magic' }).ok).toBe(false)
  expect(suggestFocus(state, model.id, null).ok).toBe(true)
})

test('a save keeps wishes, and forgets what is gone', () => {
  const load = (save: object) => migrateSave(JSON.parse(JSON.stringify(save)))?.focus
  const state = runDays(unwrap(suggestFocus(withTrader(1, 40), model.id, energy)), 3)
  expect(load(state)).toEqual(state.focus)
  const { focus: _, ...old } = state
  expect(load(old)?.plans).toEqual({})
  const wish = { scope: 'sector', sector: 'Magic' }
  const gone = load({ ...state, focus: { ...state.focus, plans: { nobody: {}, [model.id]: { wish } } } })
  expect(Object.keys(gone?.plans ?? {})).toEqual([model.id])
  expect(gone?.plans[model.id]?.wish).toBeNull()
})

test('most analysts keep a field in which they can find hidden gems', () => {
  const scout = STAFF_CANDIDATES.find(({ role }) => role === 'analyst')
  if (!scout) throw new Error('No analyst')
  const narrow = SEEDS.filter((seed) => {
    const state = withTrader(seed, 40)
    const picked = chooseFocus({ ...state, staff: [...state.staff, createStaffMember(scout)] })
    return picked.staff[1]?.assignment.scope === 'ticker'
  })
  expect(narrow.length).toBeLessThan(SEEDS.length / 4)
})
