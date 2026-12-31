import { TICKS_PER_DAY } from '../../data/config'
import { ROLES } from '../../data/roles'
import { ARCHETYPES_BY_ID } from '../../data/staff'
import type { GameState, StaffRole } from '../../types/game'
import { canScoutFor, getAdPrice, getAdProblem, getFirmSearch, getGuests, getNextOpenDay, getPinLimit } from '../hiringPool'
import { isFeatureOn } from '../switches'

/** What stands above the people who look for a job. */
export interface HiringBoardView {
  /** Recruits now, and how many come without an open day. */
  taken: number
  places: number
  /** Days until somebody new can come. Null while every place is taken. */
  nextInDays: number | null
  /** How far the name of the firm has got, 0 to 1. */
  growth: number
  /** Null for a firm that nobody knows yet. */
  openDay: { inDays: number; guests: number } | null
  ad: { price: number; problem: string | null; waitDays: number }
  pins: { used: number; all: number }
  /** Null without an HR manager. */
  scout: { manager: string; role: StaffRole | null; options: { id: StaffRole; label: string }[] } | null
}

const toDays = (state: GameState, tick: number): number => Math.max(0, Math.ceil((tick - state.tick) / TICKS_PER_DAY))

/** Null while recruits or their pool are switched off. */
export function getHiringBoard(state: GameState): HiringBoardView | null {
  if (!isFeatureOn('recruits') || !isFeatureOn('hiringPool')) return null
  const { recruits } = state
  const { growth, poolSize, manager } = getFirmSearch(state)
  const guests = getGuests(growth)
  const jobs = new Set([...ARCHETYPES_BY_ID.values()].filter(({ firstJob }) => !firstJob).map(({ role }) => role))
  return {
    taken: recruits.pool.length,
    places: poolSize,
    nextInDays: recruits.pool.length < poolSize ? Math.max(1, toDays(state, recruits.nextArrivalTick)) : null,
    growth,
    openDay: guests > 0 ? { inDays: toDays(state, getNextOpenDay(state.tick)), guests } : null,
    ad: { price: getAdPrice(state), problem: getAdProblem(state), waitDays: toDays(state, recruits.nextRefreshTick ?? 0) },
    pins: { used: recruits.pool.filter(({ isPinned }) => isPinned).length, all: getPinLimit(state) },
    scout: manager
      ? {
          manager: manager.name,
          role: recruits.scoutFor ?? null,
          options: [...jobs].filter((role) => canScoutFor(state, role)).map((role) => ({ id: role, label: ROLES[role].plural })),
        }
      : null,
  }
}
