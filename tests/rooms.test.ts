import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, unwrap, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { OFFICES, OFFICE_TIERS } from '../src/data/offices'
import { ROOMS, ROOMS_BY_ID } from '../src/data/rooms'
import { buildRoom, downgradeOffice, swapRooms, upgradeOffice } from '../src/engine/actions'
import { getHandledMoney } from '../src/engine/handledMoney'
import { getFreeDesks, getPlaceWorth, runRooms } from '../src/engine/roomStage'
import { getNoise, getPlaceEffect, getRoomIds, getRoomTips, isBeside } from '../src/engine/rooms'
import { migrateSave } from '../src/engine/save'
import { getRoomsView } from '../src/engine/selectors'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'

afterEach(() => setSwitchedOff())

const TOWER = 'finance-tower'

const person = (id: string, role: StaffRole, skill: number, archetypeId?: string): StaffMember => {
  const made = createTestPerson(role, skill)
  return { ...made, id, name: id, ...(archetypeId && { archetypeId }) }
}
const team = (skill: number): StaffMember[] => [
  ...Array.from({ length: 5 }, (_, i) => person(`day-${i}`, 'trader', skill, 'day-trader')),
  ...Array.from({ length: 5 }, (_, i) => person(`quant-${i}`, 'trader', skill, 'quant-trader')),
  ...Array.from({ length: 4 }, (_, i) => person(`analyst-${i}`, 'analyst', skill)),
]
function inTower(...people: StaffMember[]): GameState {
  const state = withStaff(createGame(1, 1e12), ...people)
  return { ...state, office: { ...state.office, tierId: TOWER } }
}
function live(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) state = runRooms({ ...state, tick: state.tick + TICKS_PER_DAY })
  return state
}
const sitsIn = (state: GameState, id: string): string | undefined => getRoomIds(state)[state.rooms.desks[id]?.place ?? -1]

test('rooms touch by a wall and not by a corner, and not around the edge', () => {
  expect(isBeside(0, 1, 3)).toBe(true)
  expect(isBeside(0, 3, 3)).toBe(true)
  expect(isBeside(0, 4, 3)).toBe(false)
  expect(isBeside(2, 3, 3)).toBe(false)
})

test('every floor plan fills its rows with known rooms and does not seat the whole team', () => {
  for (const { plan, staffSlots } of OFFICES) {
    if (!plan) continue
    expect(plan.rooms.length % plan.columns).toBe(0)
    expect(plan.rooms.every((id) => ROOMS_BY_ID.has(id))).toBe(true)
    const desks = plan.rooms.reduce((sum, id) => sum + (ROOMS_BY_ID.get(id)?.desks ?? 0), 0)
    expect(desks).toBeGreaterThanOrEqual(staffSlots * 0.75)
  }
})

test('noise comes through walls, and a library keeps it out', () => {
  const rooms = ['quiet-offices', 'trading-floor', 'quiet-offices']
  expect(getNoise(rooms, 0, 3)).toBe(1)
  expect(getNoise(['quiet-offices', 'trading-floor', 'library'], 1, 3)).toBeLessThan(getNoise(rooms, 1, 3))
})

test('a fast trader is better off on a loud floor, and a quant in a quiet office', () => {
  const [day, quant] = [person('a', 'trader', 60, 'day-trader'), person('b', 'trader', 60, 'quant-trader')]
  const rooms = ['trading-floor', 'training-room', 'quiet-offices']
  const book = (member: StaffMember, place: number) => {
    const { book: money, output } = getPlaceEffect(rooms, place, 3, member)
    return money * output
  }
  expect(book(day, 0)).toBeGreaterThan(book(day, 2))
  expect(book(quant, 2)).toBeGreaterThan(book(quant, 0))
})

test('people find a desk by themselves, and never more than there are', () => {
  const state = live(inTower(...team(80)), 1_500)
  const rooms = getRoomIds(state)
  rooms.forEach((id, place) => {
    const taken = Object.values(state.rooms.desks).filter((desk) => desk.place === place).length
    expect(taken).toBeLessThanOrEqual(ROOMS_BY_ID.get(id)?.desks ?? 0)
  })
  expect(Object.keys(state.rooms.desks).length).toBeGreaterThanOrEqual(12)
})

test('skilled people pick better rooms than beginners', () => {
  const rate = (skill: number) => {
    let sum = 0
    for (let seed = 1; seed <= 6; seed++) {
      const start = inTower(...team(skill))
      const state = live({ ...start, rooms: { ...start.rooms, rngState: seed * 7919 } }, 1_200)
      // The same judge for both, so that only the choice counts.
      const judged = state.staff.map((member) => {
        const desk = state.rooms.desks[member.id]
        return desk ? getPlaceWorth(state, { ...member, room: undefined }, desk.place) : 1
      })
      sum += judged.reduce((total, worth) => total + worth, 0) / judged.length
    }
    return sum / 6
  }
  expect(rate(90)).toBeGreaterThan(rate(5))
})

test('a room does something for whoever sits there, and nothing for the hallway', () => {
  const state = live(inTower(person('t', 'trader', 80, 'day-trader')), 400)
  const [trader] = state.staff
  if (!trader) throw new Error('Nobody there')
  expect(sitsIn(state, 't')).toBeDefined()
  expect(getHandledMoney(trader)).toBeGreaterThan(getHandledMoney({ ...trader, room: undefined }))
})

test('analysts help traders next door more', () => {
  const start = inTower(person('t', 'trader', 50), person('a', 'analyst', 50))
  const seat = (from: number, to: number): GameState => ({
    ...start, tick: 1e9, rooms: { ...start.rooms, desks: { a: { place: from, sinceTick: 0 }, t: { place: to, sinceTick: 0 } } },
  })
  // The research room is at 4: beside 5, and not beside 0 or 2.
  expect(getRoomTips(seat(4, 5), 'a', 't')).toBeGreaterThan(1.5)
  expect(getRoomTips(seat(4, 0), 'a', 't')).toBe(1)
})

test('building costs money and sends people to look for a new desk, and swapping is free', () => {
  const state = live(inTower(...team(80)), 800)
  const cost = OFFICE_TIERS.find(({ id }) => id === TOWER)?.plan?.roomCost ?? 0
  const place = getRoomIds(state).indexOf('trading-floor')
  const built = unwrap(buildRoom(state, place, 'library'))
  expect(built.accounts.firm.cash).toBeCloseTo(state.accounts.firm.cash - cost)
  expect(Object.values(built.rooms.desks).some((desk) => desk.place === place)).toBe(false)
  expect(buildRoom(built, place, 'library').ok).toBe(false)
  expect(buildRoom(built, 99, 'lounge').ok).toBe(false)

  const swapped = unwrap(swapRooms(state, 0, 2))
  expect(swapped.accounts.firm.cash).toBe(state.accounts.firm.cash)
  expect(getRoomIds(swapped)[0]).toBe(getRoomIds(state)[2])
  for (const id of Object.keys(state.rooms.desks)) expect(sitsIn(swapped, id)).toBe(sitsIn(state, id))
})

test('a building remembers its plan, and an office without rooms leaves nothing behind', () => {
  const seated = unwrap(buildRoom(live(inTower(person('t', 'trader', 80)), 300), 1, 'screen-wall'))
  const small = live(unwrap(downgradeOffice(seated)), 1)
  expect(small.rooms.desks).toEqual({})
  expect(small.staff.every(({ room }) => room === undefined)).toBe(true)
  expect(buildRoom(small, 1, 'lounge').ok).toBe(false)
  expect(getRoomsView(small)).toBeNull()
  expect(getRoomIds(unwrap(upgradeOffice(small)))[1]).toBe('screen-wall')
})

test('the switch takes every room away', () => {
  const state = live(inTower(...team(80)), 300)
  setSwitchedOff(['feature:rooms'])
  expect(live(state, 1).staff.every(({ room }) => room === undefined)).toBe(true)
  setSwitchedOff(ROOMS.map(({ id }) => `room:${id}`))
  expect(getFreeDesks(state)).toEqual([])
})

test('rooms survive a save, and unknown ones become what stood there at first', () => {
  const state = unwrap(buildRoom(live(inTower(...team(80)), 300), 1, 'library'))
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.rooms).toEqual(state.rooms)
  expect(loaded?.staff.map(({ room }) => room)).toEqual(state.staff.map(({ room }) => room))
  const odd = { ...state, rooms: { plans: { [TOWER]: ['sauna'] }, desks: { nobody: { place: 1 } } } }
  const mended = migrateSave(JSON.parse(JSON.stringify(odd)))
  expect(mended && getRoomIds(mended)).toEqual(OFFICE_TIERS.find(({ id }) => id === TOWER)?.plan?.rooms)
  expect(mended?.rooms.desks).toEqual({})
})
