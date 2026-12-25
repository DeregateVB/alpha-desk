import { getNeedForQuiet, ROOMS } from '../../data/rooms'
import type { GameState, RoomBonus, RoomType, StaffMember } from '../../types/game'
import { getEmployer } from '../accounts'
import { OFFICE_ACCOUNTS } from '../office'
import { getFloorPlan, getNoise, getRoomAt, getRoomIds, getRoomsBeside, getSettled } from '../rooms'
import { canDo } from '../staffTasks'
import { onlyOn } from '../switches'
import { toPercent } from './desk'

/** The rooms of a large building, and what each of them brings. */

export interface RoomChange {
  text: string
  isGood: boolean
}

export interface RoomPersonView {
  id: string
  name: string
  role: string
  /** 0 to 1. */
  settled: number
  changes: RoomChange[]
}

export interface PlaceView {
  place: number
  roomId: string
  name: string
  sign: string
  description: string
  /** What the room does, whoever sits there. */
  facts: string[]
  noise: number
  noiseWord: string
  desks: number
  people: RoomPersonView[]
  beside: string[]
}

export interface RoomOptionView {
  id: string
  name: string
  sign: string
  description: string
  facts: string[]
}

export interface RoomsView {
  columns: number
  places: PlaceView[]
  options: RoomOptionView[]
  roomCost: number
  canBuild: boolean
  /** Seated people without a desk in any room. */
  hallway: string[]
  /** What the rooms bring now, on average. Null for a job that nobody has. */
  totals: { label: string; change: number | null; isGood: boolean }[]
}

const signed = (factor: number): string => `${factor < 1 ? '−' : '+'}${toPercent(Math.abs(factor - 1))}%`

function describeBonus({ output = 1, book = 1, tiring = 1, xp = 1 }: RoomBonus): RoomChange[] {
  const list: RoomChange[] = [
    { text: `${signed(book)} money handled`, isGood: book > 1 },
    { text: `${signed(output)} quality of work`, isGood: output > 1 },
    { text: `${signed(tiring)} tiring`, isGood: tiring < 1 },
    { text: `${signed(xp)} learning`, isGood: xp > 1 },
  ]
  return list.filter((_, i) => toPercent(Math.abs(([book, output, tiring, xp][i] ?? 1) - 1)) !== 0)
}

export function describeRoom({ desks, noise, inside, beside, tips }: RoomType): string[] {
  const list = (bonus: RoomBonus) => describeBonus(bonus).map(({ text }) => text).join(', ')
  return [
    desks > 0 ? `${desks} desks` : 'No desks',
    ...(noise > 0 ? [noise > 1 ? 'Very loud' : 'A bit loud'] : []),
    ...(noise < 0 ? ['Keeps noise away from the rooms beside it'] : []),
    ...(inside ? [`Inside: ${list(inside)}`] : []),
    ...(beside ? [`Rooms beside it: ${list(beside)}`] : []),
    ...(tips ? [`Analysts in it help traders here and next door ${toPercent(tips)}% more`] : []),
  ]
}

const NOISE_WORDS: readonly [upTo: number, word: string][] = [[0, 'Silent'], [0.5, 'Quiet'], [1.25, 'Lively'], [2, 'Loud'], [Infinity, 'Very loud']]
export const getNoiseWord = (noise: number): string => NOISE_WORDS.find(([upTo]) => noise <= upTo)?.[1] ?? ''

/** Null in a building without rooms. */
export function getRoomsView(state: GameState): RoomsView | null {
  const plan = getFloorPlan(state)
  if (!plan) return null
  const rooms = getRoomIds(state)
  const team = state.staff.filter(({ accountId }) => OFFICE_ACCOUNTS.includes(getEmployer(accountId)))
  const { desks } = state.rooms
  const places = rooms.flatMap((_, place): PlaceView[] => {
    const room = getRoomAt(rooms, place)
    if (!room) return []
    const noise = getNoise(rooms, place, plan.columns)
    return [
      {
        place,
        roomId: room.id,
        name: room.name,
        sign: room.sign,
        description: room.description,
        facts: describeRoom(room),
        noise,
        noiseWord: getNoiseWord(noise),
        desks: room.desks,
        people: team.flatMap((member) => {
          const desk = desks[member.id]
          return desk?.place === place ? [getPersonView(member, getSettled(desk.sinceTick, state.tick))] : []
        }),
        beside: getRoomsBeside(rooms, place, plan.columns).map(({ name }) => name),
      },
    ]
  })
  return {
    columns: plan.columns,
    places,
    options: onlyOn('room', ROOMS).map((room) => ({ id: room.id, name: room.name, sign: room.sign, description: room.description, facts: describeRoom(room) })),
    roomCost: plan.roomCost,
    canBuild: state.accounts.firm.cash >= plan.roomCost,
    hallway: team.filter(({ id }) => !desks[id]).map(({ name }) => name),
    totals: getTotals(team),
  }
}

const getPersonView = (member: StaffMember, settled: number): RoomPersonView => ({
  id: member.id,
  name: member.name,
  role: getNeedForQuiet(member) >= 1 ? 'needs quiet' : getNeedForQuiet(member) === 0 ? 'likes it loud' : '',
  settled,
  changes: describeBonus({ ...member.room, ...(canDo(member, 'trade') ? {} : { book: 1 }) }),
})

function getTotals(team: readonly StaffMember[]): RoomsView['totals'] {
  const average = (people: readonly StaffMember[], key: keyof RoomBonus) =>
    people.length === 0 ? null : people.reduce((sum, { room }) => sum + (room?.[key] ?? 1), 0) / people.length - 1
  const tiring = average(team, 'tiring')
  return [
    { label: 'Money that traders handle', change: average(team.filter((member) => canDo(member, 'trade')), 'book'), isGood: true },
    { label: 'How well people work', change: average(team, 'output'), isGood: true },
    { label: 'How fast people tire', change: tiring, isGood: false },
    { label: 'How fast people learn', change: average(team, 'xp'), isGood: true },
  ]
}

/** One line for the card of anybody. Null without a desk in a room. */
export function getDeskRoomView(state: GameState, member: StaffMember): { room: string; changes: string[] } | null {
  const desk = state.rooms.desks[member.id]
  const room = desk && getFloorPlan(state) ? getRoomAt(getRoomIds(state), desk.place) : undefined
  return desk && room ? { room: room.name, changes: getPersonView(member, 1).changes.map(({ text }) => text) } : null
}
