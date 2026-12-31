import {
  MAX_SKILL,
  MASTER_LEVEL,
  RESEARCH_MAX_BOOST,
  ROOM_MOVE_WORTH,
  ROOM_REST_WORTH,
  ROOM_REVIEW_DAYS,
  ROOM_SCALE,
  ROOM_XP_WORTH,
  TICKS_PER_DAY,
} from '../data/config'
import type { DeskPlace, GameState, StaffMember } from '../types/game'
import { getEmployer } from './accounts'
import { decide } from './decision'
import { OFFICE_ACCOUNTS } from './office'
import { nextUniform } from './rng'
import { getFloorPlan, getPlaceEffect, getRoomAt, getRoomEffect, getRoomIds, getSettled, getTipsBetween, isSameEffect } from './rooms'
import { getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'

/**
 * How people pick a room. The player only decides what is where. Every few days one person looks
 * around and asks what each free desk would be worth to them. Skilled people see more
 * of the building and judge it better, so a good team makes more of a good floor plan.
 */

/** What a place is worth to somebody, as a share of all that they do. 1 is a desk in the hallway. */
export function getPlaceWorth(state: GameState, member: StaffMember, place: number): number {
  const plan = getFloorPlan(state)
  if (!plan) return 1
  const rooms = getRoomIds(state)
  const { output, book, tiring, xp } = getPlaceEffect(rooms, place, plan.columns, member)
  const trades = canDo(member, 'trade')
  const advises = canDo(member, 'advise')
  const rest = ROOM_REST_WORTH * (1 - tiring)
  // Nobody at the top has anything left to learn.
  const lesson = ROOM_XP_WORTH * (xp - 1) * Math.max(0, 1 - member.level / MASTER_LEVEL)
  return output * (trades ? book : 1) + rest + lesson + (trades || advises ? getTipsWorth(state, member, place, plan.columns) : 0)
}

/** What analysts and traders bring each other from there. A trader has it from the best one only. */
function getTipsWorth(state: GameState, member: StaffMember, place: number, columns: number): number {
  const rooms = getRoomIds(state)
  const advises = canDo(member, 'advise')
  const tips = state.staff.flatMap((other) => {
    const desk = state.rooms.desks[other.id]
    const fits = canDo(other, advises ? 'trade' : 'advise') && other.accountId === member.accountId && other.id !== member.id
    if (!desk || !fits) return []
    return [
      advises
        ? getTipsBetween(rooms, place, desk.place, columns)
        : getTipsBetween(rooms, desk.place, place, columns) * getEffectiveness(other),
    ]
  })
  if (tips.length === 0) return 0
  const sum = advises ? tips.reduce((total, tip) => total + tip, 0) / tips.length : Math.max(...tips)
  return RESEARCH_MAX_BOOST * sum
}

/** Everybody with a seat in the office. Whoever is with a client keeps their desk. */
const getPeople = (state: GameState): StaffMember[] =>
  state.staff.filter(({ accountId }) => OFFICE_ACCOUNTS.includes(getEmployer(accountId)))

/** Desks of people who left, or whose room is gone, are free again. */
export function clearDesks(state: GameState): GameState {
  const rooms = getFloorPlan(state) ? getRoomIds(state) : []
  const here = new Set(getPeople(state).map(({ id }) => id))
  const used = rooms.map(() => 0)
  const all = Object.entries(state.rooms.desks)
  const kept = all.filter(([id, { place }]) => {
    if (!here.has(id) || (used[place] ?? Infinity) >= (getRoomAt(rooms, place)?.desks ?? 0)) return false
    used[place] = (used[place] ?? 0) + 1
    return true
  })
  return kept.length === all.length ? state : { ...state, rooms: { ...state.rooms, desks: Object.fromEntries(kept) } }
}

/** One person looks for a better desk. Whoever has none comes first. */
function review(state: GameState): GameState {
  const people = getPeople(state).filter(isWorking)
  const { desks } = state.rooms
  const homeless = people.filter(({ id }) => !desks[id])
  const free = getFreeDesks(state)
  if (free.length === 0) return state
  const candidates = homeless.length > 0 ? homeless : people
  const luck = nextUniform(state.rooms.rngState)
  const person = candidates[Math.floor(luck.value * candidates.length)]
  if (!person) return state
  const desk = desks[person.id]
  const present = desk ? getPlaceWorth(state, person, desk.place) + ROOM_MOVE_WORTH * getSettled(desk.sinceTick, state.tick) : 0
  const options = free
    .filter((place) => place !== desk?.place)
    .map((place) => ({ choice: place, value: getPlaceWorth(state, person, place) - present, scale: ROOM_SCALE }))
  const { rngState, picked } = decide(luck.rngState, options, getEffectiveness(person) * MAX_SKILL)
  const moved: DeskPlace | null = picked && { place: picked.choice, sinceTick: state.tick }
  return { ...state, rooms: { ...state.rooms, rngState, desks: moved ? { ...desks, [person.id]: moved } : desks } }
}

/** Places with a desk that nobody uses. */
export function getFreeDesks(state: GameState): number[] {
  const rooms = getRoomIds(state)
  const used = Object.values(state.rooms.desks)
  return rooms.flatMap((_, place) =>
    used.filter((desk) => desk.place === place).length < (getRoomAt(rooms, place)?.desks ?? 0) ? [place] : [],
  )
}

/** Writes on everybody what their room does. Also after a change of the plan, so that nothing old stays. */
export function applyRooms(state: GameState): GameState {
  let isChanged = false
  const staff = state.staff.map((member) => {
    const room = getRoomEffect(state, member)
    if (isSameEffect(room, member.room) && Boolean(room) === Boolean(member.room)) return member
    isChanged = true
    const { room: _, ...bare } = member
    return room ? { ...bare, room } : bare
  })
  return isChanged ? { ...state, staff } : state
}

/** Once per market day. Also without the feature, so that nobody keeps an old bonus. */
export function runRooms(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const kept = clearDesks(state)
  const isDue = getFloorPlan(kept) !== null && kept.tick % (ROOM_REVIEW_DAYS * TICKS_PER_DAY) === 0
  return applyRooms(isDue ? review(kept) : kept)
}
