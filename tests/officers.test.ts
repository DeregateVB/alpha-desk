import { expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import {
  CLEANER_WAGE_PER_MINUTE,
  RISK_STOP_DAYS,
  TICKS_PER_DAY,
  USUAL_CLEANLINESS,
} from '../src/data/config'
import { assignStaff } from '../src/engine/actions'
import { getModifiers } from '../src/engine/modifiers'
import { isStopped } from '../src/engine/riskOffice'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getUpkeepBreakdown } from '../src/engine/upkeep'
import type { GameState, StaffMember } from '../src/types/game'
import { runDays } from './helpers'

const team = (size: number): StaffMember[] =>
  Array.from({ length: size }, (_, i) => ({ ...createTestPerson('analyst', 30), id: `a${i}` }))

const clean = (state: GameState) => state.office.housekeeping

test('a small team changes nothing about the office, and a large one makes it dirty', () => {
  const small = runDays(withStaff(createInitialState(1), ...team(4)), 60)
  expect(clean(small).cleanliness).toBeCloseTo(USUAL_CLEANLINESS)
  const large = runDays(withStaff(createInitialState(1), ...team(12)), 60)
  expect(clean(large).cleanliness).toBeLessThan(USUAL_CLEANLINESS - 0.1)
  expect(clean(large).cleaners).toBe(0)
})

test('an office manager hires cleaners, who cost money and help everyone', () => {
  const start = withStaff(createInitialState(1), ...team(11), createTestPerson('officeManager', 80))
  const state = runDays(start, 100)
  const { cleaners, cleanliness } = clean(state)
  expect(cleaners).toBeGreaterThan(1)
  expect(cleanliness).toBeGreaterThan(0.8)
  expect(getUpkeepBreakdown(state).cleaning).toBe(cleaners * CLEANER_WAGE_PER_MINUTE)
  expect(getModifiers(state).moraleOffset).toBeGreaterThan(0)

  // Nobody is left to employ them.
  const alone = runDays({ ...state, staff: team(11) }, 1)
  expect(clean(alone).cleaners).toBe(0)
})

/** Plays until the officer closes something. */
function playToStop(): GameState {
  const traders = ['a', 'b'].map((id) => ({
    ...createTestPerson('trader', 15),
    id,
    mandate: { budgetShare: 1 },
  }))
  let state = withStaff(createInitialState(4), ...traders, createTestPerson('riskOfficer', 80))
  for (let day = 0; day < 300 && state.risk.stops.length === 0; day++) state = runDays(state, 1)
  return state
}

test('a risk officer closes a trade, and nobody buys it back until the stop is over', () => {
  let state = playToStop()
  const [stop] = state.risk.stops
  if (!stop) throw new Error('Nothing was stopped')
  expect(state.desk.trades.some((t) => t.reason === 'stopped' && t.assetId === stop.assetId)).toBe(true)
  const heldBy = state.desk.positions.filter(({ assetId }) => assetId === stop.assetId).length

  while (state.tick + TICKS_PER_DAY < stop.endsTick) {
    state = runDays(state, 1)
    if (!isStopped(state, 'firm', stop.assetId)) break
    const now = state.desk.positions.filter(({ assetId }) => assetId === stop.assetId).length
    expect(now).toBeLessThanOrEqual(heldBy)
  }
  state = runDays(state, RISK_STOP_DAYS + 1)
  expect(state.staff.find(({ role }) => role === 'riskOfficer')?.record.closedTrades).toBeGreaterThan(0)
})

test('people with a post of their own have no assignment', () => {
  const state = withStaff(createInitialState(1), createTestPerson('riskOfficer', 50))
  expect(assignStaff(state, 'test-riskOfficer', { scope: 'macro' }).ok).toBe(false)
})

test('stops and cleaners survive a save, and broken ones are dropped', () => {
  const state = playToStop()
  const save = JSON.parse(JSON.stringify(state)) as GameState
  expect(migrateSave(save)?.office.housekeeping).toEqual(state.office.housekeeping)
  expect(migrateSave({ ...save, risk: { stops: [{ assetId: 'gone' }, null] } })?.risk.stops).toEqual([])
  const { risk: _risk, ...old } = save
  expect(migrateSave({ ...old, office: { tierId: 'home-office' } })?.risk.stops).toEqual([])
})

test('a stop holds until it ends, also after a reload when the officer has left', () => {
  const state = playToStop()
  const alone = { ...state, staff: state.staff.filter(({ role }) => role !== 'riskOfficer') }
  expect(migrateSave(JSON.parse(JSON.stringify(alone)))?.risk.stops).toEqual(state.risk.stops)
})
