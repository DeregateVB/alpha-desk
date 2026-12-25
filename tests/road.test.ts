import { afterEach, expect, test } from 'vitest'
import { hireLike, hireManager } from '../balance/grades'
import { withHabits } from '../balance/players'
import { unwrap } from '../balance/setups'
import { buyBest, pickCustomers } from '../balance/startupPlayers'
import {
  addStartupHelper, applyForPermit, buildSections, buyLines, foundCompany, hireStaff, learnSkill, openFirstHall, openGarage,
  setRoadHidden, upgradeOffice,
} from '../src/engine/actions'
import { TABS } from '../src/data/tabs'
import { INTERNS } from '../src/data/traders'
import { COMPANY_ROAD } from '../src/engine/companyRoad'
import { followPath } from '../src/engine/firmPath'
import { FIRM_ROAD } from '../src/engine/firmRoad'
import { getMainCompany } from '../src/engine/factory'
import { getHelpers } from '../src/engine/helpers'
import { getJobSeekers } from '../src/engine/recruits'
import { getRoadView } from '../src/engine/road'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getSkillTree } from '../src/engine/skillTree'
import { setSwitchedOff } from '../src/engine/switches'
import { isInWorld } from '../src/engine/worlds'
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

test.each([['firm', FIRM_ROAD], ['company', COMPANY_ROAD]] as const)('every step of the %s has its own id and a real place', (world, road) => {
  expect(new Set(road.map(({ id }) => id)).size).toBe(road.length)
  for (const { place: { tab, page } } of road) {
    expect(isInWorld(tab, world)).toBe(true)
    if (page) expect(TABS.flatMap((entry): string[] => (entry.id === tab && 'pages' in entry ? entry.pages.map(({ id }) => id) : []))).toContain(page)
  }
})

test('the road leads from an empty garage to the first goods of the hall, and ends there', { tags: 'slow', timeout: 180_000 }, () => {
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
})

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
  expect(old && getRoadView(old, 'firm')).toBeNull()
  setSwitchedOff(['feature:road'])
  expect(getRoadView(garage(), 'company')).toBeNull()
})

test('the road of the firm leads from an empty desk to a small team, and stays over when people leave', () => {
  const firmAt = (state: GameState) => getRoadView(state, 'firm')?.now.id
  const rich = (state: GameState): GameState => ({
    ...state,
    accounts: { ...state.accounts, firm: { ...state.accounts.firm, cash: 200_000 } },
  })
  let state = createInitialState(1)
  expect(firmAt(state)).toBe('first-hire')
  state = unwrap(hireLike(state, INTERNS[0]?.id ?? ''))
  expect(firmAt(state)).toBe('first-trade')
  const [trader] = state.staff
  const [branch] = getSkillTree('trader').branches
  if (!trader || !branch) throw new Error('Nobody to teach')

  state = { ...state, staff: [{ ...trader, level: 3, record: { ...trader.record, closedTrades: 1 } }] }
  expect(firmAt(state)).toBe('first-skill')
  state = unwrap(learnSkill(state, trader.id, branch.id))
  expect(firmAt(state)).toBe('second-person')
  state = unwrap(hireLike(rich(state), INTERNS[1]?.id ?? ''))
  expect(getRoadView(state, 'firm')).toMatchObject({ now: { id: 'small-firm', progress: { share: 0.5 } } })

  state = { ...state, firmPath: { ...state.firmPath, stageId: 'small-firm' } }
  expect(firmAt(state)).toBe('first-client')
  setSwitchedOff(['feature:clients'])
  expect(firmAt(state)).toBe('first-office')
  setSwitchedOff()

  state = followPath(unwrap(upgradeOffice(state)))
  expect(firmAt(state)).toBe('small-team')
  for (const { person } of getJobSeekers(state).slice(0, 2)) state = unwrap(hireStaff(rich(state), person.id))
  state = followPath(state)
  expect(getRoadView(state, 'firm')).toBeNull()
  expect(getRoadView({ ...state, staff: [] }, 'firm')).toBeNull()
})
