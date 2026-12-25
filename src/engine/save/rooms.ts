import { OFFICE_TIERS } from '../../data/offices'
import { ROOMS_BY_ID } from '../../data/rooms'
import type { DeskPlace, RoomEffect, RoomsState, StaffMember } from '../../types/game'
import { complete, isRecord, toNumber, toRecord } from './raw'

/** Rooms of large buildings. A room that is gone from the game becomes what stood there at first. */
export function hydrateRooms(raw: unknown, tick: number, defaults: RoomsState, staff: readonly StaffMember[]): RoomsState {
  const saved = toRecord(raw)
  const plans: RoomsState['plans'] = {}
  for (const { id, plan } of OFFICE_TIERS) {
    const rooms = toRecord(saved.plans)[id]
    if (!plan || !Array.isArray(rooms)) continue
    plans[id] = plan.rooms.map((usual, place) => (ROOMS_BY_ID.has(String(rooms[place])) ? String(rooms[place]) : usual))
  }
  const desks: Record<string, DeskPlace> = {}
  const savedDesks = toRecord(saved.desks)
  for (const { id } of staff) {
    if (!Object.hasOwn(savedDesks, id)) continue
    const { place, sinceTick } = toRecord(savedDesks[id])
    if (typeof place !== 'number' || !Number.isInteger(place) || place < 0) continue
    // Whether the place still has a desk is checked every day by the stage.
    desks[id] = { place, sinceTick: Math.min(tick, toNumber(sinceTick, tick, 0)) }
  }
  return { plans, desks, rngState: toNumber(saved.rngState, defaults.rngState) >>> 0 }
}

/** Undefined for somebody without a room. */
export function readRoomEffect(raw: unknown): RoomEffect | undefined {
  if (!isRecord(raw)) return undefined
  const { output, book, tiring, xp } = raw
  return complete<RoomEffect>({
    output: toNumber(output, 1, 0),
    book: toNumber(book, 1, 0),
    tiring: toNumber(tiring, 1, 0),
    xp: toNumber(xp, 1, 0),
  })
}
