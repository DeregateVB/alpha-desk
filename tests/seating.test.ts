import { afterEach, expect, test } from 'vitest'
import { createGame, withStaff } from '../balance/setups'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { SEAT_RESEARCH, SEAT_XP, TICKS_PER_DAY } from '../src/data/config'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { getSeatResearch, getSeatXp } from '../src/engine/seating'
import { getMatch, runSeating } from '../src/engine/seatingStage'
import { getOfficeTabView } from '../src/engine/selectors'
import { createStaffMember } from '../src/engine/staffMember'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'

afterEach(() => setSwitchedOff())

const pick = (role: StaffRole, index: number): StaffMember => {
  const candidate = STAFF_CANDIDATES.filter((person) => person.role === role).at(index)
  if (!candidate) throw new Error(`No ${role}`)
  return createStaffMember(candidate)
}
const trader = pick('trader', 0)
const senior = { ...pick('trader', -1), level: 30 }
const analyst = pick('analyst', -1)
const weakAnalyst = pick('analyst', 0)
const manager = pick('officeManager', -1)

const start = (...staff: StaffMember[]): GameState => withStaff(createGame(1, 50_000), ...staff)

function run(state: GameState, days: number, look: (state: GameState) => void = () => {}): GameState {
  for (let day = 0; day < days; day++) {
    state = runSeating({ ...state, tick: state.tick + TICKS_PER_DAY }, 0.05, getModifiers(state))
    look(state)
  }
  return state
}

/** The two sit together for a very long time. */
const together = (a: StaffMember, b: StaffMember): GameState => {
  const state = start(a, b, manager)
  return { ...state, tick: 1e9, office: { ...state.office, seats: [{ ids: [a.id, b.id], sinceTick: 0 }] } }
}

test('only an office manager brings people together, and pairs end without one', () => {
  expect(run(start(trader, senior, analyst), 500).office.seats).toEqual([])
  const seated = run(start(trader, senior, analyst, manager), 500)
  expect(seated.office.seats.length).toBeGreaterThan(0)
  const alone = { ...seated, staff: seated.staff.filter(({ id }) => id !== manager.id) }
  expect(run(alone, 1).office.seats).toEqual([])
})

test('nobody sits in two places, and whoever leaves makes room', () => {
  const state = run(start(trader, senior, analyst, weakAnalyst, manager), 800, ({ office }) => {
    const ids = office.seats.flatMap((pair) => pair.ids)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).not.toContain(manager.id)
  })
  const [pair] = state.office.seats
  const left = { ...state, staff: state.staff.filter(({ id }) => id !== pair?.ids[0]) }
  expect(run(left, 1).office.seats.some(({ ids }) => ids.includes(pair?.ids[0] ?? ''))).toBe(false)
})

test('an analyst helps the trader beside them more, and nobody else', () => {
  const state = together(trader, analyst)
  expect(getSeatResearch(state, analyst.id, trader.id)).toBeCloseTo(1 + SEAT_RESEARCH, 2)
  expect(getSeatResearch(state, analyst.id, senior.id)).toBe(1)
  expect(getSeatResearch({ ...state, tick: 0 }, analyst.id, trader.id)).toBe(1)
})

test('only the one with less experience learns faster', () => {
  const state = together(trader, senior)
  expect(getSeatXp(state, trader)).toBeCloseTo(1 + SEAT_XP, 2)
  expect(getSeatXp(state, senior)).toBe(1)
  expect(getSeatXp(together(trader, analyst), trader)).toBe(1)
})

test('a match is worth more with a better analyst or more to learn', () => {
  expect(getMatch(trader, analyst)).toBeGreaterThan(getMatch(trader, weakAnalyst))
  expect(getMatch(analyst, trader)).toBe(getMatch(trader, analyst))
  expect(getMatch(trader, senior)).toBeGreaterThan(getMatch(trader, { ...senior, level: 1 }))
})

test('seats are shown, saved and can be switched off', () => {
  const state = together(trader, senior)
  expect(getOfficeTabView(state).seating[0]?.effects).toHaveLength(1)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.office.seats).toEqual(state.office.seats)
  setSwitchedOff(['feature:seating'])
  expect(getSeatXp(state, trader)).toBe(1)
  expect(getOfficeTabView(state).seating).toEqual([])
})
