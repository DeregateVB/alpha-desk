import { MAX_SKILL, TICKS_PER_DAY } from '../data/config'
import { OPEN_DAY_DAYS, OPEN_DAY_GUESTS, RECRUIT_AD, RECRUIT_CEILING, RECRUIT_PINS, RECRUIT_SUPPLY, SCOUT_CHANCE, SCOUT_SLOWER } from '../data/recruits'
import { ROLES } from '../data/roles'
import type { GameState, StaffRole } from '../types/game'
import { getMainStaff } from './accounts'
import { getReputation } from './firmPath'
import { getPersonModifiers } from './person'
import { getSearch, type Search } from './hrTime'
import { getEffectiveness } from './staffMember'
import { isFeatureOn, isOn } from './switches'

/**
 * What the name of the firm and the HR manager change about the people who look for a job:
 * how many there are, how good they are already, and who comes first. `recruits.ts` makes the
 * people, and asks here how. With the feature off, or without a name, everything is as it was.
 */

export interface FirmSearch extends Search {
  /** 0 for a firm that nobody knows, and never quite 1. */
  growth: number
  /** The most that somebody of the pool can grow to. */
  ceiling: number
  /** How much more often a recruit is born with something that everybody talks about. */
  stars: number
  /** What the HR manager looks for first, and how likely each person they meet does it. */
  scout: { role: StaffRole; chance: number } | null
}

/** How far the supply has grown. */
export function getSupplyGrowth(state: GameState): number {
  if (!isFeatureOn('hiringPool')) return 0
  const reputation = getReputation(state)
  return reputation / (reputation + RECRUIT_SUPPLY.half)
}

/** With the feature off nothing holds anybody back, as before. */
export function getRecruitCeiling(growth: number): number {
  if (!isFeatureOn('hiringPool')) return MAX_SKILL
  const { nameless, fullAt } = RECRUIT_CEILING
  return Math.round(nameless + (MAX_SKILL - nameless) * Math.min(1, growth / fullAt))
}

/** How the firm looks for new people now, with all that its name brings. */
export function getFirmSearch(state: GameState): FirmSearch {
  const search = getSearch(state)
  const growth = getSupplyGrowth(state)
  const { scoutFor } = state.recruits
  const { manager } = search
  const isScouting = isFeatureOn('hiringPool') && manager && scoutFor && canScoutFor(state, scoutFor)
  return {
    ...search,
    growth,
    ceiling: getRecruitCeiling(growth),
    stars: manager ? getPersonModifiers(manager).starMult : 1,
    poolSize: search.poolSize + Math.round(growth * RECRUIT_SUPPLY.places),
    arrivalDays: search.arrivalDays * (isScouting ? SCOUT_SLOWER : 1),
    scout: isScouting
      ? { role: scoutFor, chance: SCOUT_CHANCE.min + (SCOUT_CHANCE.max - SCOUT_CHANCE.min) * Math.min(1, getEffectiveness(manager)) }
      : null,
  }
}

/** Nobody looks for a second one for a post, or for a job that has nothing to do yet. */
export const canScoutFor = (state: Pick<GameState, 'staff'>, role: StaffRole): boolean =>
  isOn('role', role) &&
  state.staff.length >= (ROLES[role].fromTeam ?? 0) &&
  !(ROLES[role].isPost && getMainStaff(state.staff).some((member) => member.role === role))

/** Points that people can do more when they come. Somebody who was better anyway gets more of it. */
export const getSkillLift = (growth: number, share: number): number =>
  Math.round(growth * (RECRUIT_SUPPLY.skill.min + (RECRUIT_SUPPLY.skill.max - RECRUIT_SUPPLY.skill.min) * share))

// Open days -----------------------------------------------------------------------------

export const getGuests = (growth: number): number => Math.round(growth * OPEN_DAY_GUESTS)

const OPEN_DAY_TICKS = Math.round(OPEN_DAY_DAYS) * TICKS_PER_DAY

export const isOpenDay = (tick: number): boolean => tick % OPEN_DAY_TICKS === 0

/** The guests of one open day leave when the next ones come. */
export const getNextOpenDay = (tick: number): number => (Math.floor(tick / OPEN_DAY_TICKS) + 1) * OPEN_DAY_TICKS

// Ads and pins --------------------------------------------------------------------------

/** A larger name needs a larger ad. */
export const getAdPrice = (state: GameState): number =>
  Math.round((RECRUIT_AD.price * (1 + RECRUIT_AD.perGrowth * getSupplyGrowth(state))) / 50) * 50

export function getPinLimit(state: GameState): number {
  const { manager } = getSearch(state)
  const { alone, best } = RECRUIT_PINS
  return manager ? alone + Math.round((best - alone) * Math.min(1, getEffectiveness(manager) * (MAX_SKILL / 90))) : alone
}

/** Why an ad cannot run now. Null if it can. */
export function getAdProblem(state: GameState): string | null {
  if ((state.recruits.nextRefreshTick ?? 0) > state.tick) return 'The last ad still runs.'
  if (state.recruits.pool.length > 0 && state.recruits.pool.every(({ isPinned, isHeld }) => isPinned || isHeld)) return 'Everybody on the list is pinned or waits for you.'
  return state.accounts.firm.cash < getAdPrice(state) ? 'Not enough cash' : null
}
