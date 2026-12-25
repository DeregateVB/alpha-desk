import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { OFFICE_TIERS } from '../src/data/offices'
import { getBreakRules, getOfficeAttention, getSupport } from '../src/engine/officeTime'
import { supportPeople } from '../src/engine/officeTimeStage'
import { getOfficeTimeView, getSupportedByView } from '../src/engine/officeTimeView'
import { migrateSave } from '../src/engine/save'
import { getBurnoutRate } from '../src/engine/staff'
import { BASE_MODIFIERS } from '../src/engine/modifiers'
import { getOutput } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import { getUpkeepBreakdown } from '../src/engine/upkeep'
import type { GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const trader = (id: string, skill: number): StaffMember => ({ ...createTestPerson('trader', skill), id, name: id })
const manager = (setting = 0, change: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('officeManager', 80), id: 'host', name: 'host', mandate: { budgetShare: 0.5, setting }, ...change,
})
const holding = (id: string) => manager(0, { items: [id], perks: [id] })
const office = (...staff: StaffMember[]) => withStaff(createInitialState(1), ...staff)
const TEAM = [trader('great', 90), trader('fair', 50), trader('weak', 10)]

/** Only the office manager thinks, day after day. */
function think(state: GameState, days = 100): GameState {
  for (let i = 0; i < days; i++) state = supportPeople({ ...state, tick: state.tick - (state.tick % TICKS_PER_DAY) + TICKS_PER_DAY })
  return state
}
const find = (state: GameState, id: string) => state.staff.find((member) => member.id === id)!
const units = (state: GameState, id: string) => state.attention.people.host?.parts[id]?.units ?? 0

test('whoever does most for the firm gets most of the time, and works better or tires less', () => {
  const state = think(office(...TEAM, manager()))
  expect(units(state, 'great')).toBeGreaterThanOrEqual(units(state, 'weak'))
  expect(getOfficeTimeView(state, find(state, 'host'))?.attention).toBe(getOfficeAttention(find(state, 'host')))
  const great = find(state, 'great')
  expect(getOutput(great)).toBeGreaterThan(getOutput(TEAM[0]!))
  expect(getBurnoutRate(great, BASE_MODIFIERS)).toBeLessThan(getBurnoutRate(TEAM[0]!, BASE_MODIFIERS))
  expect(getSupportedByView(state, great)?.effect).toMatch(/works \d+% better and tires \d+% slower/)
})

test('the setting chooses between rest and output, and output makes people tired', () => {
  const [rest, output] = [getSupport(manager(-1), 1), getSupport(manager(1), 1)]
  expect(rest.output).toBe(1)
  expect(rest.tiring).toBeLessThan(0.85)
  expect(output.output).toBeGreaterThan(1.05)
  expect(output.tiring).toBeGreaterThan(1)
})

test('support ends when the manager leaves, or with the switch off', () => {
  const state = think(office(...TEAM, manager()))
  const alone = think({ ...state, staff: state.staff.filter(({ id }) => id !== 'host') }, 1)
  expect(alone.staff.some(({ support }) => support)).toBe(false)
  setSwitchedOff(['feature:officeTime'])
  expect(think(state, 1).staff.some(({ support }) => support)).toBe(false)
})

test('the items do what they say', () => {
  expect(getBreakRules(office(holding('coffee-machine'))).recovery).toBeGreaterThan(1.2)

  const tier = OFFICE_TIERS.at(-1)!
  const rent = (host: StaffMember, team: StaffMember[] = []) => {
    const state = office(...team, host)
    return getUpkeepBreakdown({ ...state, office: { ...state.office, tierId: tier.id } }).rent
  }
  expect(rent(manager())).toBe(tier.rentPerMinute)
  expect(rent(holding('bunch-of-keys'))).toBeLessThan(rent(holding('bunch-of-keys'), TEAM))
  expect(rent(holding('bunch-of-keys'))).toBeGreaterThanOrEqual(0)

  const away = (host: StaffMember) => {
    const tired = TEAM.map((member) => ({ ...member, burnout: 0.4995 }))
    let state = office({ ...tired[0]!, onBreak: true, burnout: 0.4 }, tired[1]!, tired[2]!, host)
    state = runDays(state, 1)
    return state.staff.filter(({ onBreak }) => onBreak).length
  }
  expect(away(manager())).toBe(3)
  expect(away(holding('wall-planner'))).toBe(1)
})

test('a save keeps the plan and the support', () => {
  const state = runDays(office(...TEAM, manager()), 100)
  expect(findBrokenNumbers(state)).toEqual([])
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))!
  expect(loaded.attention).toEqual(state.attention)
  expect(loaded.staff.map(({ support }) => support)).toEqual(state.staff.map(({ support }) => support))
})
