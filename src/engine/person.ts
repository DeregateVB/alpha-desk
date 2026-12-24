import { TEACHING_EFFORT } from '../data/config'
import { PERKS_BY_ID } from '../data/perks'
import { getNatureId } from '../data/staff'
import type { FeatureId } from '../data/features'
import type { GameModifiers, Learner, Perk, PersonModifiers, StaffMember } from '../types/game'
import { addLeanings, type Leanings } from './decision'
import { stackModifiers } from './stacking'
import { isFeatureOn, isOn } from './switches'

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
  lookMult: 1,
  newsMult: 1,
  scoutMult: 1,
  momentMult: 1,
  teachingMult: 1,
  insightMult: 1,
  macroFocusMult: 1,
  sectorFocusMult: 1,
  tickerFocusMult: 1,
}

/** What to switch off to test a game without one kind of perk. */
const PERK_FEATURES: Readonly<Record<Perk['kind'], FeatureId>> = {
  skill: 'skillTrees',
  line: 'skillLines',
  item: 'items',
  trait: 'traits',
  type: 'staffNatures',
}

type PerkOwner = Pick<Learner, 'traits' | 'perks'> & Partial<Pick<StaffMember, 'archetypeId'>>

/**
 * Everything that changes how a person works: the nature of their type, what they were born with, and what they
 * got since then. Every pipeline asks this, so nobody else needs to know where a perk is
 * from.
 */
export const getPerks = ({ traits = [], perks, archetypeId }: PerkOwner): Perk[] =>
  [...(archetypeId === undefined ? [] : [getNatureId(archetypeId)]), ...traits, ...perks].flatMap((id) => {
    const perk = PERKS_BY_ID.get(id)
    return perk && isOn('perk', id) && isFeatureOn(PERK_FEATURES[perk.kind]) ? perk : []
  })

/** The only place where personal bonuses are combined. */
export function getPersonModifiers(
  member: PerkOwner & Partial<Pick<StaffMember, 'studentId'>>,
): Readonly<PersonModifiers> {
  const perks = getPerks(member)
  if (perks.length === 0 && !member.studentId) return BASE_PERSON_MODIFIERS
  const parts = perks.map(({ modifiers }) => modifiers)
  if (member.studentId) parts.push({ outputMult: 1 - TEACHING_EFFORT })
  return stackModifiers(BASE_PERSON_MODIFIERS, parts)
}

/** What one person is drawn to by nature. */
export const getNature = (member: PerkOwner): Leanings =>
  addLeanings(...getPerks(member).flatMap(({ leanings }) => leanings ?? []))

/** What the perks of one person do for the whole firm. */
export const getFirmContributions = (member: StaffMember): Partial<GameModifiers>[] =>
  getPerks(member).flatMap(({ firmModifiers }) => firmModifiers ?? [])

export const getSalary = (
  member: PerkOwner & Pick<StaffMember, 'salaryPerMinute'>,
): number =>
  member.salaryPerMinute * getPersonModifiers(member).salaryMult
