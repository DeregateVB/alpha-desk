import {
  CARE_XP,
  INVITE_PER_PART,
  INVITE_PICKS,
  MAX_SKILL,
  RECRUIT_POOL_EXTRA,
  SCHOOL_REPORT,
  SEARCH_SPEED,
} from '../data/config'
import { RECRUIT_ARRIVAL_DAYS, RECRUIT_POOL_SIZE } from '../data/recruits'
import { HR_ATTENTION } from '../data/skillCurves'
import type { GameState, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { readCurve } from './curve'
import type { Parts } from './helping'
import { OFFICE_ACCOUNTS } from './office'
import { getPersonModifiers } from './person'
import { getSkillLimit } from './potential'
import { findPostHolder, getEffectiveness } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * What an HR manager does with their time. They have a few parts of it, more with their
 * level. A part goes to the search for new people, or to one person of the team, who then
 * learns faster and shows sooner what is in them (`hrTimeStage.ts` decides).
 *
 * With the feature off, they invite as many people as in earlier versions and nobody
 * learns from them.
 */

/** Stands for the search for new people among those who get time. */
export const SEARCHING = 'searching'

type Office = Pick<GameState, 'staff' | 'attention'>

const findManager = ({ staff }: Pick<GameState, 'staff'>): StaffMember | undefined =>
  findPostHolder({ staff }, 'inviteRecruits', OFFICE_ACCOUNTS)

/** Into how many parts they divide their time. */
export const getHrAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(HR_ATTENTION, level))

/** Undefined as long as nobody has made a plan. */
export const getHrParts = ({ attention }: Pick<GameState, 'attention'>, manager: StaffMember): Parts | undefined =>
  isFeatureOn('hrTime') && Object.hasOwn(attention.people, manager.id) ? attention.people[manager.id]?.parts : undefined

/** How many people they meet before they invite one. */
export const getPicks = (manager: StaffMember, units: number): number =>
  Math.max(1, Math.round((1 + INVITE_PER_PART * units) * getPersonModifiers(manager).inviteMult))

export interface Search {
  /** The HR manager. Without one whoever happens to come by applies. */
  manager: StaffMember | undefined
  picks: number
  /** Days until the next person can come. */
  arrivalDays: number
  /** How many people look for a job here at the same time. */
  poolSize: number
}

/** How the firm looks for new people now. */
export function getSearch(office: Office): Search {
  const manager = findManager(office)
  const usual = { manager, picks: manager ? INVITE_PICKS : 1, arrivalDays: RECRUIT_ARRIVAL_DAYS, poolSize: RECRUIT_POOL_SIZE }
  if (!manager) return usual
  if (hasAbility(manager, 'addressBook')) usual.poolSize += RECRUIT_POOL_EXTRA
  const parts = getHrParts(office, manager)
  if (!parts) return usual
  const units = parts[SEARCHING]?.units ?? 0
  return { ...usual, picks: getPicks(manager, units), arrivalDays: RECRUIT_ARRIVAL_DAYS / (1 + SEARCH_SPEED * units) }
}

/** How much a person can still grow, from 0 to 1. */
export const getRoom = (member: StaffMember): number =>
  Math.max(0, getSkillLimit(member) - Math.max(...Object.values(member.skills))) / MAX_SKILL

/** How much faster somebody learns with so many parts of the manager's time. */
export function getCareLesson(manager: StaffMember, member: StaffMember | null, units: number): number {
  const promise = member && hasAbility(manager, 'schoolReport') ? 1 + SCHOOL_REPORT * getRoom(member) : 1
  return CARE_XP * getEffectiveness(manager) * getPersonModifiers(manager).coachingMult * promise * (units / (units + 1))
}

/** What the XP of a person is multiplied by. */
export function getCareLessons(state: GameState, member: StaffMember): number {
  if (!isFeatureOn('hrTime')) return 1
  const manager = findManager(state)
  const units = manager ? (getHrParts(state, manager)?.[member.id]?.units ?? 0) : 0
  return manager && units > 0 ? 1 + getCareLesson(manager, member, units) : 1
}

/** How much a talk with somebody matters, next to one with others. */
export function getTalkWeight(state: GameState, manager: StaffMember, id: string, isEmployed: boolean): number {
  const parts = getHrParts(state, manager)
  if (!parts) return 1
  if (isEmployed) return 0.5 + (parts[id]?.units ?? 0)
  return (3 * (parts[SEARCHING]?.units ?? 0)) / getHrAttention(manager)
}
