import { KEYS_RENT, OFFICE_OUTPUT, OFFICE_PUSH, OFFICE_REST } from '../data/config'
import { OFFICE_ATTENTION } from '../data/skillCurves'
import type { GameState, StaffMember, StaffSupport } from '../types/game'
import { hasAbility } from './abilities'
import { readCurve } from './curve'
import type { Parts } from './helping'
import { getOfficeManager } from './housekeeping'
import { countSeatedStaff, getStaffSlots } from './office'
import { getNature, getPersonModifiers } from './person'
import { getEffectiveness, isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * What an office manager does for people, apart from the cleaners. They have a few parts of
 * their time, more with their level, and give them to people (`officeTimeStage.ts` decides).
 * Whoever gets some works better, or tires more slowly. Which of the two it is depends on
 * what the manager leans to.
 *
 * What a person gets is written on them as `support`, so everything that reads how well
 * somebody works sees it.
 */

/** Into how many parts they divide their time. */
export const getOfficeAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(OFFICE_ATTENTION, level))

/** Undefined as long as nobody has made a plan. */
export const getOfficeParts = ({ attention }: Pick<GameState, 'attention'>, manager: StaffMember): Parts | undefined =>
  isFeatureOn('officeTime') && Object.hasOwn(attention.people, manager.id) ? attention.people[manager.id]?.parts : undefined

/** What so many parts do for a person. Whoever pushes people makes them tired. */
export function getSupport(manager: StaffMember, units: number): StaffSupport {
  const strength = getEffectiveness(manager) * getPersonModifiers(manager).hostMult * (units / (units + 1))
  const push = getNature(manager).output ?? 0
  return {
    output: 1 + OFFICE_OUTPUT * strength * (1 + push),
    tiring: 1 / (1 + OFFICE_REST * strength * (1 - push)) + OFFICE_PUSH * strength * Math.max(0, push),
  }
}

/** What the office manager does for breaks. Read once for everybody. */
export interface BreakRules {
  /** How much faster people recover while they are away. */
  recovery: number
  /** Nobody leaves while a colleague of the same job is away. */
  isPlanned: boolean
}

export function getBreakRules(state: GameState): BreakRules {
  const manager = isFeatureOn('officeTime') ? getOfficeManager(state) : undefined
  if (!manager) return { recovery: 1, isPlanned: false }
  return { recovery: getPersonModifiers(manager).breakMult, isPlanned: hasAbility(manager, 'wallPlanner') }
}

/** Whether somebody of the same job is away already. */
export const isColleagueAway = (state: GameState, { id, role, accountId }: StaffMember): boolean =>
  state.staff.some((other) => other.id !== id && other.role === role && other.accountId === accountId && !isWorking(other))

/** What the office costs a minute, from the rent in the contract. */
export function getRent(state: GameState, rent: number): number {
  const manager = isFeatureOn('officeTime') ? getOfficeManager(state) : undefined
  if (!manager) return rent
  const empty = hasAbility(manager, 'bunchOfKeys') ? Math.max(0, getStaffSlots(state) - countSeatedStaff(state)) : 0
  // Others only pay for a desk here, so the office never earns money.
  return Math.max(0, rent * getPersonModifiers(manager).rentMult - empty * KEYS_RENT)
}
