import { TEACHING_EFFORT } from '../data/config'
import { PERKS_BY_ID } from '../data/perks'
import { getSettingLeanings } from '../data/jobSettings'
import { getNatureId } from '../data/staff'
import type { FeatureId } from '../data/features'
import type { GameModifiers, Learner, Perk, PersonModifiers, StaffMember } from '../types/game'
import { addLeanings, type Leanings } from './decision'
import { stackModifiers } from './stacking'
import { getSwitches, isFeatureOn, isOn } from './switches'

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
  watchMult: 1,
  crisisMult: 1,
  cleaningMult: 1,
  hostMult: 1,
  breakMult: 1,
  rentMult: 1,
  findDealMult: 1,
  earlyDealMult: 1,
  haggleMult: 1,
  machineMult: 1,
  careMult: 1,
  testMult: 1,
  meetMult: 1,
  dealMult: 1,
  patienceMult: 1,
  slipMult: 1,
  lookMult: 1,
  newsMult: 1,
  scoutMult: 1,
  momentMult: 1,
  teachingMult: 1,
  inviteMult: 1,
  insightMult: 1,
  backingMult: 1,
  bondMult: 1,
  digMult: 1,
  coachingMult: 1,
  reviewMult: 1,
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

type PerkOwner = Pick<Learner, 'traits' | 'perks'> & Partial<Pick<Learner, 'role'>> & Partial<Pick<StaffMember, 'archetypeId'>>

type ModifiedPerson = PerkOwner & Partial<Pick<StaffMember, 'studentId'>>

/** Together with `perks` and the switches, all that the bonuses of a person follow from. */
interface Known extends Pick<ModifiedPerson, 'traits' | 'archetypeId'> {
  switches: ReturnType<typeof getSwitches>
  list: Perk[]
  /** By whether they teach somebody. */
  modifiers: Map<boolean, Readonly<PersonModifiers>>
}

/**
 * Everybody is asked for their bonuses many times a tick, and they hardly ever change. So the
 * result is kept with the list of perks, which is replaced and never edited. A person is a new
 * object in every tick and cannot be the key.
 */
const known = new WeakMap<readonly string[], Known>()

function recall({ traits, perks, archetypeId }: PerkOwner): Known {
  const last = known.get(perks)
  const switches = getSwitches()
  if (last && last.switches === switches && last.traits === traits && last.archetypeId === archetypeId) return last
  const list = [...(archetypeId === undefined ? [] : [getNatureId(archetypeId)]), ...(traits ?? []), ...perks].flatMap((id) => {
    const perk = PERKS_BY_ID.get(id)
    return perk && isOn('perk', id) && isFeatureOn(PERK_FEATURES[perk.kind]) ? perk : []
  })
  const now = { traits, archetypeId, switches, list, modifiers: new Map() }
  known.set(perks, now)
  return now
}

/**
 * Everything that changes how a person works: the nature of their type, what they were born with, and what they
 * got since then. Every pipeline asks this, so nobody else needs to know where a perk is
 * from.
 */
export const getPerks = (member: PerkOwner): readonly Perk[] => recall(member).list

/** The only place where personal bonuses are combined. */
export function getPersonModifiers(member: ModifiedPerson): Readonly<PersonModifiers> {
  const { list, modifiers } = recall(member)
  const isTeaching = !!member.studentId
  let result = modifiers.get(isTeaching)
  if (!result) {
    const parts = list.map((perk) => perk.modifiers)
    if (isTeaching) parts.push({ outputMult: 1 - TEACHING_EFFORT })
    result = parts.length === 0 ? BASE_PERSON_MODIFIERS : stackModifiers(BASE_PERSON_MODIFIERS, parts)
    modifiers.set(isTeaching, result)
  }
  return result
}

/** What one person is drawn to, by nature and by the setting of their job. */
export const getNature = (member: PerkOwner & Partial<Pick<StaffMember, 'mandate'>>): Leanings =>
  addLeanings(
    ...getPerks(member).flatMap(({ leanings }) => leanings ?? []),
    ...(member.mandate?.setting ? [getSettingLeanings(member.role, member.mandate.setting)] : []),
  )

/** What the perks of one person do for the whole firm. */
export const getFirmContributions = (member: StaffMember): Partial<GameModifiers>[] =>
  getPerks(member).flatMap(({ firmModifiers }) => firmModifiers ?? [])

export const getSalary = (
  member: PerkOwner & Pick<StaffMember, 'salaryPerMinute'>,
): number =>
  member.salaryPerMinute * getPersonModifiers(member).salaryMult
