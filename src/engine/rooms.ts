import { ROOM_NOISE_LOSS, ROOM_SETTLE_DAYS, ROOM_TIPS, TICKS_PER_DAY } from '../data/config'
import { getNeedForQuiet, ROOMS_BY_ID } from '../data/rooms'
import type { FloorPlan, GameState, RoomBonus, RoomEffect, RoomsState, RoomType, StaffMember } from '../types/game'
import { getOfficeTier } from './office'
import { hashText } from './rng'
import { isFeatureOn, isOn } from './switches'

/**
 * Rooms of a large building. The player decides what is where, and people pick a room by
 * themselves (`roomStage.ts`). What counts is the room somebody sits in, and the rooms beside it.
 *
 * What a room does is written on the person as `room`, like the support of an office manager.
 * Only the help of an analyst depends on two people, so `getRoomTips` works it out.
 */

export const createRooms = (seed: number): RoomsState => ({ plans: {}, desks: {}, rngState: hashText(`rooms:${seed}`) })

/** Null in a building without a floor plan. */
export const getFloorPlan = (state: Pick<GameState, 'office'>): FloorPlan | null =>
  isFeatureOn('rooms') ? (getOfficeTier(state as GameState).plan ?? null) : null

/** Ids of the rooms now, row by row. */
export const getRoomIds = (state: GameState): readonly string[] =>
  state.rooms.plans[state.office.tierId] ?? getFloorPlan(state)?.rooms ?? []

export const getRoomAt = (rooms: readonly string[], place: number): RoomType | undefined => {
  const id = rooms[place]
  return id !== undefined && isOn('room', id) ? ROOMS_BY_ID.get(id) : undefined
}

/** Whether they share a wall. */
export function isBeside(a: number, b: number, columns: number): boolean {
  const [rowA, rowB] = [Math.floor(a / columns), Math.floor(b / columns)]
  return rowA === rowB ? Math.abs(a - b) === 1 : Math.abs(rowA - rowB) === 1 && a % columns === b % columns
}

export const getRoomsBeside = (rooms: readonly string[], place: number, columns: number): RoomType[] =>
  rooms.flatMap((_, other) => (isBeside(place, other, columns) ? (getRoomAt(rooms, other) ?? []) : []))

/** How loud it is in a room: its own noise, and half of what comes through the walls. */
export function getNoise(rooms: readonly string[], place: number, columns: number): number {
  const beside = getRoomsBeside(rooms, place, columns).reduce((sum, { noise }) => sum + noise, 0)
  return Math.max(0, (getRoomAt(rooms, place)?.noise ?? 0) + beside / 2)
}

const NOTHING: RoomEffect = { output: 1, book: 1, tiring: 1, xp: 1 }

/** What a place does for a person. `settled` is how far they have got used to it, from 0 to 1. */
export function getPlaceEffect(
  rooms: readonly string[],
  place: number,
  columns: number,
  member: Pick<StaffMember, 'archetypeId' | 'role'>,
  settled = 1,
): RoomEffect {
  const parts: RoomBonus[] = [
    getRoomAt(rooms, place)?.inside ?? {},
    ...getRoomsBeside(rooms, place, columns).map(({ beside }) => beside ?? {}),
  ]
  const add = (key: keyof RoomBonus) => 1 + settled * parts.reduce((sum, part) => sum + (part[key] ?? 1) - 1, 0)
  // Nobody has to get used to noise to be bothered by it.
  const calm = 1 / (1 + ROOM_NOISE_LOSS * getNoise(rooms, place, columns) * getNeedForQuiet(member))
  // Cuts divide, so that three lounges never let anybody work without getting tired.
  const slower = parts.reduce((sum, { tiring = 1 }) => sum + (tiring < 1 ? 1 / tiring - 1 : 0), 0)
  const faster = parts.reduce((sum, { tiring = 1 }) => sum + (tiring > 1 ? tiring - 1 : 0), 0)
  return {
    output: add('output') * calm,
    book: add('book') * calm,
    tiring: (1 + faster) / (1 + slower * settled),
    xp: add('xp'),
  }
}

/** How far somebody has got used to their room. From 0 on the first day toward 1. */
export function getSettled(sinceTick: number, tick: number): number {
  const days = Math.max(0, tick - sinceTick) / TICKS_PER_DAY
  return days / (days + ROOM_SETTLE_DAYS)
}

/** What the room does for somebody now. Undefined without a desk in one. */
export function getRoomEffect(state: GameState, member: StaffMember): RoomEffect | undefined {
  const plan = getFloorPlan(state)
  const desk = state.rooms.desks[member.id]
  if (!plan || !desk) return undefined
  return getPlaceEffect(getRoomIds(state), desk.place, plan.columns, member, getSettled(desk.sinceTick, state.tick))
}

export const isSameEffect = (a: RoomEffect | undefined, b: RoomEffect | undefined): boolean =>
  (Object.keys(NOTHING) as (keyof RoomEffect)[]).every((key) => (a ?? NOTHING)[key] === (b ?? NOTHING)[key])

/** How much more an analyst in `from` helps a trader in `to`, once both are used to their rooms. */
export function getTipsBetween(rooms: readonly string[], from: number, to: number, columns: number): number {
  if (from !== to && !isBeside(from, to, columns)) return 0
  return ROOM_TIPS + (getRoomAt(rooms, from)?.tips ?? 0)
}

/** What an analyst's help to a trader is multiplied by, because of where the two sit. */
export function getRoomTips(state: GameState, analystId: string, traderId: string): number {
  const { desks } = state.rooms
  const [from, to] = [desks[analystId], desks[traderId]]
  const plan = from && to ? getFloorPlan(state) : null
  if (!plan || !from || !to) return 1
  const settled = getSettled(Math.max(from.sinceTick, to.sinceTick), state.tick)
  return 1 + settled * getTipsBetween(getRoomIds(state), from.place, to.place, plan.columns)
}
