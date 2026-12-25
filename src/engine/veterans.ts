import {
  MAX_SKILL,
  MIN_SKILL,
  VETERAN_GUESS_WIDTH,
  VETERAN_JUDGMENT,
  VETERAN_KEEN,
  VETERAN_LEADERSHIP,
  VETERAN_LEVELS,
  VETERAN_MORALE,
} from '../data/config'
import { ROLES } from '../data/roles'
import { ARCHETYPES_BY_ID } from '../data/staff'
import { CHIEF_ARCHETYPE, VETERAN_ROLES } from '../data/teams'
import type { GameState, JobRecord, StaffMember, StaffPotential } from '../types/game'
import { findJobOf } from './clients'
import { getItemsInUse, getPossibleItems } from './items'
import { getPotentialShare } from './potential'
import { createRolls } from './rng'
import { getFirstPlan } from './skillTree'
import { isFeatureOn } from './switches'
import { getJobSkill } from './teams'
import { isOnTrial } from './trial'

/**
 * Traders and analysts who become chiefs. Leading is a talent of its own, so the best trader may
 * be a poor chief. Nobody loses anything for good: the old job is kept, and whoever stops
 * leading goes back to it.
 */

export const isVeteran = ({ role }: Pick<StaffMember, 'role'>): boolean => isFeatureOn('veteranChiefs') && VETERAN_ROLES.includes(role)

/** Why somebody cannot become a chief right now. Null if they can. */
export function getVeteranProblem(state: GameState, member: StaffMember): string | null {
  if (!isVeteran(member)) return 'Pick a desk leader, a trader or an analyst.'
  if (findJobOf(state, member.id)) return `${member.name} is away with a client.`
  if (isOnTrial(state, member.id)) return `${member.name} is on trial. Keep them first.`
  if (member.study) return `${member.name} is on a course.`
  return state.teams.list.some(({ chiefId }) => chiefId === member.id) ? `${member.name} leads a team already.` : null
}

// Born with it ------------------------------------------------------------------------

const getTalent = (id: string): number => createRolls(`leads-${id}`)()

/** Whether they would like to lead. It says nothing about how good they are at it. */
export const isKeen = ({ id }: Pick<StaffMember, 'id'>): boolean => createRolls(`wants-to-lead-${id}`)() < VETERAN_KEEN

function getLeadership({ id, level }: Pick<StaffMember, 'id' | 'level'>): number {
  const { base, talent, level: most, halfLevel } = VETERAN_LEADERSHIP
  return base + talent * getTalent(id) + (most * level) / (level + halfLevel)
}

/** How well they would lead on the first day. Only the engine may read it, see `getLeadGuess`. */
export const getLeadSkill = (member: StaffMember): number =>
  member.otherJob?.skills.leadership ?? getLeadership(member)

/** What the player may know. The better somebody is known, the narrower it gets. */
export function getLeadGuess(state: Pick<GameState, 'insight'>, member: StaffMember): { low: number; high: number } {
  const real = getLeadSkill(member)
  const width = member.otherJob ? 0 : VETERAN_GUESS_WIDTH * (1 - getPotentialShare(state, member.id))
  const at = createRolls(`lead-guess-${member.id}`)()
  return {
    low: Math.max(MIN_SKILL, Math.floor(real - at * width)),
    high: Math.min(MAX_SKILL, Math.ceil(real + (1 - at) * width)),
  }
}

// Changing the job --------------------------------------------------------------------

function pickJob({ role, archetypeId, skills, potential, perks, items, skillPlan, line, level, xp, giftedPoints }: StaffMember): JobRecord {
  return { role, archetypeId, skills, potential, perks, items, skillPlan, line, level, xp, ...(giftedPoints !== undefined && { giftedPoints }) }
}

/** Half of it is how far they could get before, and half their talent for leading. */
function getChiefPotential(member: StaffMember, best: number): StaffPotential | null {
  const { potential } = member
  if (!potential) return null
  const limit = (potential.limit + 50 + (MAX_SKILL - 50) * getTalent(member.id)) / 2
  return { ...potential, limit: Math.round(Math.min(MAX_SKILL, Math.max(best, limit))) }
}

function createChiefJob(state: Pick<GameState, 'skillPlans' | 'newLearnAlone'>, member: StaffMember): JobRecord {
  const role = ARCHETYPES_BY_ID.get(CHIEF_ARCHETYPE)?.role ?? 'deskLeader'
  const leadership = getLeadership(member)
  const judgment = Math.max(MIN_SKILL, VETERAN_JUDGMENT * getJobSkill(member))
  const own: readonly string[] = getPossibleItems(role).map(({ id }) => id)
  const items = member.items.filter((id) => own.includes(id))
  return {
    role,
    archetypeId: CHIEF_ARCHETYPE,
    skills: Object.fromEntries(ROLES[role].skills.map((skill) => [skill, skill === 'leadership' ? leadership : judgment])),
    potential: getChiefPotential(member, Math.max(leadership, judgment)),
    perks: getItemsInUse(member).filter((id) => items.includes(id)),
    items,
    skillPlan: getFirstPlan(state, role),
    line: null,
    level: Math.max(1, Math.floor(member.level * VETERAN_LEVELS)),
    xp: 0,
  }
}

function changeJob(member: StaffMember, job: JobRecord): StaffMember {
  const { giftedPoints: _gifted, ...person } = member
  const { setting: _setting, ...mandate } = member.mandate
  return { ...person, ...job, mandate, studentId: null, assignment: { scope: 'macro' }, otherJob: pickJob(member) }
}

/** A trader or analyst who leads from now on. Those who did it before go on where they stopped. */
export function becomeChief(state: Pick<GameState, 'skillPlans' | 'newLearnAlone'>, member: StaffMember): StaffMember {
  const morale = member.morale + (isKeen(member) ? VETERAN_MORALE.keen : VETERAN_MORALE.unwilling)
  return { ...changeJob(member, member.otherJob ?? createChiefJob(state, member)), morale: Math.min(1, Math.max(0, morale)) }
}

/** Back to the old job. Anybody else stays as they are. */
export const stopLeading = (member: StaffMember): StaffMember =>
  member.otherJob && !isOldJob(member) ? changeJob(member, member.otherJob) : member

/** Whether they do now what they did before they led. */
const isOldJob = ({ role }: Pick<StaffMember, 'role'>): boolean => VETERAN_ROLES.includes(role)
