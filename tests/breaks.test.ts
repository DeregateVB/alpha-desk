import { afterEach, expect, test } from 'vitest'
import { createTestPerson, unwrap, withStaff } from '../balance/setups'
import { BREAK_RETURN_LEVEL, DEFAULT_BREAK_AT } from '../src/data/config'
import { setBreakAt } from '../src/engine/actions'
import { migrateSave } from '../src/engine/save'
import { isWorking } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

afterEach(() => setSwitchedOff())

const tired = (burnout: number): GameState =>
  withStaff(createInitialState(1), { ...createTestPerson('trader', 30), burnout }, { ...createTestPerson('analyst', 30), burnout })
const [trader, analyst] = tired(0).staff.map(({ id }) => id)
const atWork = (state: GameState) => state.staff.map(isWorking)

test('people go for a break by themselves and come back rested', () => {
  expect(atWork(runDays(tired(DEFAULT_BREAK_AT - 0.1), 2))).toEqual([true, true])
  const away = runDays(tired(DEFAULT_BREAK_AT), 1)
  expect(atWork(away)).toEqual([false, false])
  expect(away.journal.some(({ kind }) => kind === 'burnedOut')).toBe(false)
  const loaded = migrateSave(JSON.parse(JSON.stringify(away)))
  expect(loaded && atWork(loaded)).toEqual([false, false])
  let state = away
  while (!atWork(state)[0] && state.tick < 20 * 200) state = runDays(state, 1)
  expect(state.staff[0]?.burnout).toBeLessThanOrEqual(BREAK_RETURN_LEVEL + 0.01)
  expect(atWork(runDays(state, 1))[0]).toBe(true)
})

test('the player says when, for one person or for everyone', () => {
  const own = unwrap(setBreakAt(tired(0.6), trader ?? '', 0.8))
  expect(atWork(runDays(own, 1))).toEqual([true, false])
  const loaded = migrateSave(JSON.parse(JSON.stringify(unwrap(setBreakAt(own, null, 0.9)))))
  expect(loaded && atWork(runDays(loaded, 1))).toEqual([true, true])
  expect(setBreakAt(own, analyst ?? '', 0).ok).toBe(false)
  expect(setBreakAt(own, 'nobody', 0.5).ok).toBe(false)
  setSwitchedOff(['feature:breaks'])
  expect(atWork(runDays(tired(0.9), 1))).toEqual([true, true])
})
