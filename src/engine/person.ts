import { TEACHING_EFFORT } from '../data/config'
import { PERKS_BY_ID } from '../data/perks'
import type { GameModifiers, Learner, Perk, PersonModifiers, StaffMember } from '../types/game'
import { stackModifiers } from './stacking'

/** The modifier pipeline of one person. Firm-wide bonuses are combined in `modifiers.ts`. */

export const BASE_PERSON_MODIFIERS: Readonly<PersonModifiers> = {
  outputMult: 1,
  xpMult: 1,
  burnoutRateMult: 1,
  salaryMult: 1,
  bookLimitMult: 1,
  positionShareMult: 1,
  temptationMult: 1,
  researchMult: 1,
  cautionMult: 1,
  stopDaysMult: 1,
  cleaningMult: 1,
  slipMult: 1,
  newsMult: 1,
  scoutMult: 1,
  momentMult: 1,
  teachingMult: 1,
  macroFocusMult: 1,
  sectorFocusMult: 1,
  tickerFocusMult: 1,
}

/**
 * Everything that changes how a person works: what they were born with, and what they
 * got since then. Every pipeline asks this, so nobody else needs to know where a perk is
 * from.
 */
export const getPerks = ({ traits = [], perks }: Pick<Learner, 'traits' | 'perks'>): Perk[] =>
  [...traits, ...perks].flatMap((id) => PERKS_BY_ID.get(id) ?? [])

/** The only place where personal bonuses are combined. */
export function getPersonModifiers(
  member: Pick<Learner, 'traits' | 'perks'> & Partial<Pick<StaffMember, 'studentId'>>,
): Readonly<PersonModifiers> {
  const perks = getPerks(member)
  if (perks.length === 0 && !member.studentId) return BASE_PERSON_MODIFIERS
  const parts = perks.map(({ modifiers }) => modifiers)
  if (member.studentId) parts.push({ outputMult: 1 - TEACHING_EFFORT })
  return stackModifiers(BASE_PERSON_MODIFIERS, parts)
}

/** What the perks of one person do for the whole firm. */
export const getFirmContributions = (member: StaffMember): Partial<GameModifiers>[] =>
  getPerks(member).flatMap(({ firmModifiers }) => firmModifiers ?? [])

export const getSalary = (
  member: Pick<Learner, 'traits' | 'perks'> & Pick<StaffMember, 'salaryPerMinute'>,
): number =>
  member.salaryPerMinute * getPersonModifiers(member).salaryMult
