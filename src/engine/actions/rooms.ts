import { ROOMS_BY_ID } from '../../data/rooms'
import type { GameState } from '../../types/game'
import { applyRooms, clearDesks } from '../roomStage'
import { getFloorPlan, getRoomIds } from '../rooms'
import { isOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, ok, payFromFirm } from './shared'

/** What is where in a large building. Who sits there is up to the people. */

const setPlan = (state: GameState, rooms: string[]): GameState => ({
  ...state,
  rooms: { ...state.rooms, plans: { ...state.rooms.plans, [state.office.tierId]: rooms } },
})

/** Puts another room in one place. Whoever sat there looks for a new desk. */
export function buildRoom(state: GameState, place: number, roomId: string): ActionResult {
  const plan = getFloorPlan(state)
  const rooms = getRoomIds(state)
  const room = ROOMS_BY_ID.get(roomId)
  if (!plan) return fail('This office has no rooms to plan.')
  if (!room || !isOn('room', roomId)) return fail('Unknown room.')
  if (rooms[place] === undefined) return fail('There is no such place.')
  if (rooms[place] === roomId) return fail(`There is a ${room.name.toLowerCase()} here already.`)
  const paid = payFromFirm(state, plan.roomCost, `Not enough cash for a ${room.name.toLowerCase()}.`)
  if (!paid.ok) return paid
  const desks = Object.fromEntries(Object.entries(state.rooms.desks).filter(([, desk]) => desk.place !== place))
  const next = setPlan(paid.state, rooms.map((id, at) => (at === place ? roomId : id)))
  return ok(applyRooms({ ...next, rooms: { ...next.rooms, desks } }))
}

/** Free, but everybody in the two rooms has to settle in again. */
export function swapRooms(state: GameState, a: number, b: number): ActionResult {
  const rooms = getRoomIds(state)
  const [first, second] = [rooms[a], rooms[b]]
  if (!getFloorPlan(state) || first === undefined || second === undefined || a === b) return fail('Pick two places.')
  const next = setPlan(state, rooms.map((id, at) => (at === a ? second : at === b ? first : id)))
  const desks = Object.fromEntries(
    Object.entries(state.rooms.desks).map(([id, desk]) => {
      if (desk.place !== a && desk.place !== b) return [id, desk]
      return [id, { place: desk.place === a ? b : a, sinceTick: state.tick }]
    }),
  )
  return ok(applyRooms(clearDesks({ ...next, rooms: { ...next.rooms, desks } })))
}
