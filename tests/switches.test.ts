import { afterEach, describe, expect, it, test } from 'vitest'
import { runEverything } from '../balance/scenarios/strategies'
import { FEATURES } from '../src/data/features'
import { getStaffTabView, getMarketRows, getOfficeTabView } from '../src/engine/selectors'
import { getFactoryView } from '../src/engine/factoryView'
import { getGroupView } from '../src/engine/subsidiaryView'
import { migrateSave } from '../src/engine/save'
import { getSwitchKey, isOn, setSwitchedOff } from '../src/engine/switches'
import { flipSwitch, readSwitches, SWITCH_GROUPS, SWITCH_KEYS } from '../src/engine/switchList'
import type { GameState } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'
import everySystem from './saves/every-system-v5.json'

/** Everything that can be switched off has to leave a game that works. */

afterEach(() => setSwitchedOff())

function load(): GameState {
  const state = migrateSave(everySystem)
  if (!state) throw new Error('The save did not load')
  return state
}

const VIEWS = [getStaffTabView, getMarketRows, getOfficeTabView, getFactoryView, getGroupView]

function play(days: number): GameState {
  let state = load()
  for (let day = 0; day < days; day++) state = runDays(runEverything(state), 1)
  return state
}

/** Long enough for a review of the team, a permit and a report. */
const DAYS = 30

const everythingOn = JSON.stringify(play(DAYS))

/** The save has no use for them in the first days. */
const QUIET = ['rescueLoan', 'automation', 'ruleResults', 'wishes', 'road']

describe.each(Object.keys(FEATURES))('without the feature %s', (id) => {
  it('the game goes on, in another way', () => {
    setSwitchedOff([getSwitchKey('feature', id)])
    const state = play(DAYS)
    expect(findBrokenNumbers(state)).toEqual([])
    for (const getView of VIEWS) expect(() => getView(state)).not.toThrow()
    if (!QUIET.includes(id)) expect(JSON.stringify(state) === everythingOn).toBe(false)
  })
})

test.each(SWITCH_GROUPS.map((group) => [group.label, group] as const))('without all of: %s', (_, group) => {
  setSwitchedOff(group.entries.map(({ id }) => getSwitchKey(group.kind, id)))
  const state = play(DAYS)
  expect(findBrokenNumbers(state)).toEqual([])
  for (const getView of VIEWS) expect(() => getView(state)).not.toThrow()
  expect(JSON.stringify(state) === everythingOn).toBe(false)
})

test('what is off stays in the save', () => {
  const before = play(DAYS)
  setSwitchedOff(SWITCH_KEYS)
  const loaded = migrateSave(JSON.parse(JSON.stringify(before)))
  setSwitchedOff()
  expect(loaded).toEqual(migrateSave(JSON.parse(JSON.stringify(before))))
})

test('no two entries share a switch', () => {
  expect(new Set(SWITCH_KEYS).size).toBe(SWITCH_KEYS.length)
})

test('a switch can be flipped, and unknown ones are ignored', () => {
  setSwitchedOff(flipSwitch('job:floor'))
  expect(isOn('job', 'floor')).toBe(false)
  setSwitchedOff(flipSwitch('job:floor'))
  expect(isOn('job', 'floor')).toBe(true)
  expect(readSwitches('["job:floor","job:gone",7]')).toEqual(['job:floor'])
  expect(readSwitches('broken')).toEqual([])
})
