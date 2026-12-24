import {
  MAX_SKILL,
  RESEARCH_MAX_BOOST,
  SEAT_LESSON_VALUE,
  SEAT_RESEARCH,
  SEAT_REVIEW_DAYS,
  SEAT_SCALE,
  SEAT_XP,
  TICKS_PER_DAY,
} from '../data/config'
import type { GameModifiers, GameState, SeatPair, StaffAssignment, StaffMember } from '../types/game'
import { decide } from './decision'
import { OFFICE_ACCOUNTS } from './office'
import { hashText, nextUniform } from './rng'
import { getCloseness, getSeatLesson } from './seating'
import { findPostHolder, getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'

/**
 * How the office manager decides who sits together. Every few days they look at one person,
 * and at who would be the best neighbour. Moving someone costs what two have got used to.
 */

/** How often two of these fields meet on the same stock, roughly. */
function getOverlap(analyst: StaffAssignment, trader: StaffAssignment): number {
  if (analyst.scope === 'macro' || trader.scope === 'macro') return analyst.scope === trader.scope ? 1 : 0.5
  if (analyst.scope === 'sector' && trader.scope === 'sector') return analyst.sector === trader.sector ? 1 : 0
  if (analyst.scope === 'ticker' && trader.scope === 'ticker') return analyst.assetId === trader.assetId ? 1 : 0
  return 0.3
}

/** What two bring each other once they know each other, in shares of a skill. */
export function getMatch(a: StaffMember, b: StaffMember): number {
  const lesson = Math.max(getSeatLesson(a, b), getSeatLesson(b, a)) * SEAT_XP * SEAT_LESSON_VALUE
  const [trader, analyst] = canDo(a, 'trade') ? [a, b] : [b, a]
  if (!canDo(trader, 'trade') || !canDo(analyst, 'advise') || a.accountId !== b.accountId) return lesson
  const gap = Math.max(0, 1 - getEffectiveness(trader))
  const help = gap * RESEARCH_MAX_BOOST * getEffectiveness(analyst) * SEAT_RESEARCH
  return lesson + help * getOverlap(analyst.assignment, trader.assignment)
}

/** Once per market day. Without an office manager, everyone sits where they like. */
export function runSeating(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const people = new Map(
    state.staff.filter(({ accountId }) => OFFICE_ACCOUNTS.includes(accountId)).map((m) => [m.id, m]),
  )
  const hasManager = [...people.values()].some((member) => canDo(member, 'seatPeople'))
  const { seats } = state.office
  // Whoever left makes room.
  const kept = hasManager ? seats.filter(({ ids }) => ids.every((id) => people.has(id))) : []
  const next = kept.length === seats.length ? state : withSeats(state, kept)
  const manager = findPostHolder(state, 'seatPeople', OFFICE_ACCOUNTS)
  if (!manager || state.tick % (SEAT_REVIEW_DAYS * TICKS_PER_DAY) !== 0) return next

  // Luck of its own, so that a desk never changes the market.
  const luck = nextUniform(hashText(`seat:${manager.id}:${state.tick}`))
  const candidates = [...people.values()].filter((member) => canSit(member, manager))
  const person = candidates[Math.floor(luck.value * candidates.length)]
  if (!person) return next
  const getWorth = (pair: SeatPair | undefined): number => {
    const [a, b] = (pair?.ids ?? []).map((id) => people.get(id))
    return pair && a && b ? getMatch(a, b) * (1 + getCloseness(pair, state.tick)) : 0
  }
  const find = (id: string) => kept.find(({ ids }) => ids.includes(id))
  const present = find(person.id)
  const options = candidates.flatMap((other) => {
    if (other === person || present?.ids.includes(other.id)) return []
    const value = getMatch(person, other) - getWorth(present) - getWorth(find(other.id))
    return [{ choice: other, value, scale: SEAT_SCALE }]
  })
  const { picked } = decide(luck.rngState, options, getEffectiveness(manager) * MAX_SKILL)
  if (!picked) return next
  const pair: SeatPair = { ids: [person.id, picked.choice.id], sinceTick: state.tick }
  const others = kept.filter(({ ids }) => !ids.some((id) => pair.ids.includes(id)))
  return withSeats(state, [...others, pair])
}

const canSit = (member: StaffMember, manager: StaffMember): boolean =>
  member !== manager && isWorking(member)

const withSeats = (state: GameState, seats: SeatPair[]): GameState => ({
  ...state,
  office: { ...state.office, seats },
})
