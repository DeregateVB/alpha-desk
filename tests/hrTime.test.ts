import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { INVITE_PICKS, TICKS_PER_DAY } from '../src/data/config'
import { RECRUIT_ARRIVAL_DAYS, RECRUIT_POOL_SIZE } from '../src/data/recruits'
import { getCareLesson, getCareLessons, getHrAttention, getSearch, SEARCHING } from '../src/engine/hrTime'
import { planHrTime } from '../src/engine/hrTimeStage'
import { getCaredByView, getHrTimeView } from '../src/engine/hrTimeView'
import { updateInsight } from '../src/engine/insight'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const trader = (id: string, limit: number): StaffMember => ({ ...createTestPerson('trader', 30), id, name: id, potential: { limit, guessAt: 0.5 } })
const manager = (setting = 0, change: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('hrManager', 80), id: 'hr', name: 'hr', mandate: { budgetShare: 0.5, setting }, ...change,
})
const office = (...staff: StaffMember[]) => withStaff(createInitialState(1), ...staff)
const TEAM = [trader('gem', 95), trader('done', 30), trader('fair', 55)]

/** Only the HR manager thinks, day after day. */
function think(state: GameState, days = 200): GameState {
  for (let i = 0; i < days; i++) state = planHrTime({ ...state, tick: state.tick - (state.tick % TICKS_PER_DAY) + TICKS_PER_DAY })
  return state
}
const units = (state: GameState, id: string) => state.attention.people.hr?.parts[id]?.units ?? 0
const find = (state: GameState, id: string) => state.staff.find((member) => member.id === id)!

test('they help whoever can still grow, and look for new people as well', () => {
  const state = think(office(...TEAM, manager()))
  expect(units(state, 'gem')).toBeGreaterThan(units(state, 'done'))
  expect(units(state, SEARCHING)).toBeGreaterThan(0)
  expect(getCareLessons(state, find(state, 'gem'))).toBeGreaterThan(1.1)
  expect(getCaredByView(state, find(state, 'gem'))?.manager).toBe('hr')
  expect(getHrTimeView(state, find(state, 'hr'))?.traders.at(-1)?.id).toBe(SEARCHING)
})

test('the setting decides how many people they meet, but never all of it', () => {
  const [own, usual, talents] = [-1, 0, 1].map((setting) => think(office(...TEAM, manager(setting)))) as [GameState, GameState, GameState]
  expect(getSearch(talents).picks).toBeGreaterThan(getSearch(usual).picks)
  expect(getSearch(usual).picks).toBeGreaterThan(getSearch(own).picks)
  expect(getSearch(talents).arrivalDays).toBeLessThan(getSearch(own).arrivalDays)
  expect(units(talents, SEARCHING)).toBeLessThan(getHrAttention(find(talents, 'hr')))
  expect(getCareLessons(own, find(own, 'gem'))).toBeGreaterThan(getCareLessons(talents, find(talents, 'gem')))
})

test('the items do what they say', () => {
  const holding = (id: string) => manager(0, { items: [id], perks: [id] })
  expect(getSearch(office(holding('address-book'))).poolSize).toBe(RECRUIT_POOL_SIZE + 1)

  const gain = (hr: StaffMember, limit: number) => getCareLesson(hr, trader('x', limit), 1)
  expect(gain(holding('school-report'), 95)).toBeGreaterThan(gain(holding('school-report'), 30) * 1.5)
  expect(gain(manager(), 95)).toBe(gain(manager(), 30))

  const rest = (hr: StaffMember) => {
    let state = office({ ...trader('tired', 95), burnout: 60 }, hr)
    state = think(state, 5)
    for (let i = 0; i < 400; i++) state = updateInsight({ ...state, tick: state.tick + TICKS_PER_DAY })
    return find(state, 'tired').burnout
  }
  expect(rest(holding('worn-armchair'))).toBeLessThan(rest(manager()))
})

test('with the switch off it is as before, and without a manager by chance', () => {
  const state = think(office(...TEAM, manager(1)))
  setSwitchedOff(['feature:hrTime'])
  expect(getSearch(state)).toMatchObject({ picks: INVITE_PICKS, arrivalDays: RECRUIT_ARRIVAL_DAYS, poolSize: RECRUIT_POOL_SIZE })
  expect(getCareLessons(state, find(state, 'gem'))).toBe(1)
  expect(getHrTimeView(state, find(state, 'hr'))).toBeNull()
  setSwitchedOff()
  expect(getSearch(office(...TEAM)).picks).toBe(1)
})

test('a save keeps the plan', () => {
  const state = runDays(office(...TEAM, manager()), 100)
  expect(findBrokenNumbers(state)).toEqual([])
  expect(units(state, SEARCHING)).toBeGreaterThan(0)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))!.attention).toEqual(state.attention)
})
