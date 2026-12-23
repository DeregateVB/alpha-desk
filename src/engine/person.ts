import { PERKS_BY_ID } from '../data/perks'
import type { PersonModifiers, StaffMember } from '../types/game'

/** The modifier pipeline of one person. Firm-wide bonuses are in `modifiers.ts`. */

export const BASE_PERSON_MODIFIERS: Readonly<PersonModifiers> = {
  outputMult: 1,
  xpMult: 1,
  burnoutRateMult: 1,
  salaryMult: 1,
  bookLimitMult: 1,
}

const KEYS = Object.keys(BASE_PERSON_MODIFIERS) as (keyof PersonModifiers)[]

/** The only place where personal bonuses are combined. */
export function getPersonModifiers(member: StaffMember): Readonly<PersonModifiers> {
  if (member.perks.length === 0) return BASE_PERSON_MODIFIERS
  const result = { ...BASE_PERSON_MODIFIERS }
  for (const id of member.perks) {
    const modifiers = PERKS_BY_ID.get(id)?.modifiers ?? {}
    for (const key of KEYS) result[key] *= modifiers[key] ?? 1
  }
  return result
}

export const getSalary = (member: StaffMember): number =>
  member.salaryPerMinute * getPersonModifiers(member).salaryMult
