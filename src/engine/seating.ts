import {
  SEAT_CLOSE_DAYS,
  SEAT_LEVELS,
  SEAT_RESEARCH,
  SEAT_XP,
  TICKS_PER_DAY,
} from '../data/config'
import type { GameState, SeatPair, StaffMember } from '../types/game'
import { isFeatureOn } from './switches'

/**
 * Who sits together in the office. Two neighbours pick things up from each other, more the
 * longer they share a desk: an analyst is a better help to the trader beside them, and
 * whoever has less experience learns faster. Only an office manager decides about it, in
 * `seatingStage.ts`.
 */

export const getPair = ({ office }: Pick<GameState, 'office'>, id: string): SeatPair | undefined =>
  isFeatureOn('seating') ? office.seats.find(({ ids }) => ids.includes(id)) : undefined

/** How well two know each other's way of working. From 0 on the first day toward 1. */
export function getCloseness({ sinceTick }: SeatPair, tick: number): number {
  const days = Math.max(0, tick - sinceTick) / TICKS_PER_DAY
  return days / (days + SEAT_CLOSE_DAYS)
}

/** What an analyst's help to a trader is multiplied by. */
export function getSeatResearch(state: GameState, analystId: string, traderId: string): number {
  const pair = getPair(state, traderId)
  return pair?.ids.includes(analystId) ? 1 + SEAT_RESEARCH * getCloseness(pair, state.tick) : 1
}

/** How much `member` can learn from somebody of the same job beside them. 0 to 1. */
export const getSeatLesson = (member: StaffMember, neighbour: StaffMember): number =>
  member.role === neighbour.role
    ? Math.min(1, Math.max(0, neighbour.level - member.level) / SEAT_LEVELS)
    : 0

/** What the XP of `member` is multiplied by, because of who sits beside them. */
export function getSeatXp(state: GameState, member: StaffMember): number {
  const pair = getPair(state, member.id)
  const neighbour = pair && state.staff.find(({ id }) => id !== member.id && pair.ids.includes(id))
  if (!neighbour) return 1
  return 1 + SEAT_XP * getSeatLesson(member, neighbour) * getCloseness(pair, state.tick)
}
