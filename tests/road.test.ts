import { afterEach, expect, test } from 'vitest'
import { hireManager } from '../balance/grades'
import { withHabits } from '../balance/players'
import { unwrap } from '../balance/setups'
import { buyBest, pickCustomers } from '../balance/startupPlayers'
import { TABS } from '../src/data/tabs'
import {
  addStartupHelper, applyForPermit, buildSections, buyLines, foundCompany, openFirstHall, openGarage, setRoadHidden,
} from '../src/engine/actions'
import { COMPANY_ROAD } from '../src/engine/companyRoad'
import { getMainCompany } from '../src/engine/factory'
import { getHelpers } from '../src/engine/helpers'
import { getRoadView } from '../src/engine/road'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState } from '../src/types/game'
import { finishSections, runDays } from './helpers'
import everySystem from './saves/every-system-v5.json'

afterEach(() => setSwitchedOff())

const at = (state: GameState) => getRoadView(state, 'company')?.now.id
const helperOf = (state: GameState) => getHelpers(state)[0]?.id ?? ''
const garage = () => {
  const state = createInitialState(4)
  return unwrap(openGarage(state, 'clothing', 'Brightline', helperOf(state)))
}
const withCash = (state: GameState, cash: number): GameState => {
  const id = state.startup?.accountId ?? getMainCompany(state)?.id ?? ''
  const account = state.accounts[id]
  if (!account) throw new Error('No account')
  return { ...state, accounts: { ...state.accounts, [id]: { ...account, cash } } }
}

test('every step has its own id and a tab of the company', () => {
  expect(new Set(COMPANY_ROAD.map(({ id }) => id)).size).toBe(COMPANY_ROAD.length)
  for (const { tab } of COMPANY_ROAD) expect(TABS.some(({ id }) => id === tab)).toBe(true)
})

test('the road leads from an empty garage to the first goods of the hall, and ends there', () => {
  const start = createInitialState(4)
  expect(getRoadView(start, 'company')).toMatchObject({ now: { id: 'start' }, then: { id: 'first-order' }, number: 1 })
  expect(at(garage())).toBe('first-order')

  const play = withHabits(pickCustomers, buyBest)
  let state = garage()
  const seen = new Set<string | undefined>()
  while (state.startup && state.tick < 20 * 6000) {
    state = play(runDays(state, 1))
    seen.add(at(state))
  }
  expect(seen).toContain('workshop')
  expect(seen).toContain('first-hall')

  state = unwrap(applyForPermit(withCash(state, 5e6), 'workshop'))
  expect(at(state)).toBe('build')
  state = finishSections(unwrap(buildSections(runDays(state, 20), 1, 1)))
  expect(at(state)).toBe('line')
  state = unwrap(buyLines(state, 1, 1))
  expect(at(state)).toBe('manager')
  state = unwrap(hireManager(state, 'manager-greta'))
  expect(at(state)).toBe('first-sales')
  expect(getRoadView(state, 'company')?.then).toBeNull()
  expect(getRoadView(runDays(state, 60), 'company')).toBeNull()
}, 180_000)

test('whoever goes another way passes the steps between', () => {
  // A second person before any tool.
  const state = withCash(garage(), 10_000)
  const helper = getHelpers(state)[0]?.id ?? ''
  expect(at(unwrap(addStartupHelper(state, helper)))).toBe('workshop')
  expect(openFirstHall(state).ok).toBe(false)
  // And a company that never had a garage starts at its permit.
  expect(at(unwrap(foundCompany(createInitialState(1), 'food', 'Brightline')))).toBe('permit')
})

test('it can be hidden, also in a save, and an old game with a factory never sees it', () => {
  const hidden = unwrap(setRoadHidden(garage(), 'company', true))
  const loaded = migrateSave(JSON.parse(JSON.stringify(hidden)))
  expect(loaded && getRoadView(loaded, 'company')?.isHidden).toBe(true)
  expect(getRoadView(unwrap(setRoadHidden(hidden, 'company', false)), 'company')?.isHidden).toBe(false)
  const old = migrateSave(everySystem)
  expect(old && getRoadView(old, 'company')).toBeNull()
  expect(getRoadView(garage(), 'firm')).toBeNull()
  setSwitchedOff(['feature:road'])
  expect(getRoadView(garage(), 'company')).toBeNull()
})
