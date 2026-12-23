import { PERKS_BY_ID } from '../data/perks'
import type { GameModifiers, PersonModifiers, StaffMember } from '../types/game'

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
  macroFocusMult: 1,
  sectorFocusMult: 1,
  tickerFocusMult: 1,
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

/** What the perks of one person do for the whole firm. */
export const getFirmContributions = (member: StaffMember): Partial<GameModifiers>[] =>
  member.perks.flatMap((id) => PERKS_BY_ID.get(id)?.firmModifiers ?? [])

export const getSalary = (member: StaffMember): number =>
  member.salaryPerMinute * getPersonModifiers(member).salaryMult
