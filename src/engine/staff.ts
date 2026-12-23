import {
  BURNOUT_RATE,
  BURNOUT_RECOVERY_RATE,
  BURNOUT_RETURN_LEVEL,
  LOW_MORALE_BURNOUT,
  MAX_STAFF_LEVEL,
  MIN_SKILL,
  MORALE_BURNOUT_PENALTY,
  MORALE_DRIFT_RATE,
  MORALE_TARGET_RESTING,
  MORALE_TARGET_UNPAID,
  MORALE_TARGET_WORKING,
  PRIMARY_SKILL_GAIN_PER_LEVEL,
  SALARY_RAISE_PER_LEVEL,
  SKILL_GAIN_PER_LEVEL,
  STAFF_XP_PER_SECOND,
} from '../data/config'
import { ROLES } from '../data/roles'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { GameModifiers, GameState, StaffMember } from '../types/game'
import { getAccount, getEmployer } from './accounts'
import { runDesk } from './desk'
import { record } from './journal'
import { getPersonModifiers } from './person'
import { growSkill } from './potential'
import { followPlan } from './skillTree'
import { getXpToNextLevel, isWorking } from './staffMember'

/** XP, levels, skill plans, burnout and morale for everyone, then the day's trading. */
export function processStaff(state: GameState, dt: number, mods: GameModifiers): GameState {
  if (state.staff.length === 0) return state
  const staff = state.staff.map((member) => {
    const unpaid = (getAccount(state, getEmployer(member.accountId))?.upkeep.unpaid ?? 0) > 0
    return stepMorale(stepBurnout(followPlan(stepXp(member, dt, mods)), dt, mods), dt, mods, unpaid)
  })
  return runDesk(recordProgress({ ...state, staff }, state.staff))
}

/** XP, levels and skill plans, and rest for those who need it. For AFK mode, where nobody tires. */
export function learnAtWork(
  state: GameState,
  workSeconds: number,
  restSeconds: number,
  mods: GameModifiers,
): GameState {
  const staff = state.staff.map((member) =>
    isWorking(member)
      ? followPlan(stepXp(member, workSeconds, mods))
      : stepBurnout(member, restSeconds, mods),
  )
  return recordProgress({ ...state, staff }, state.staff)
}

/** Writes down who reached a new level or burned out in this tick. */
function recordProgress(state: GameState, before: readonly StaffMember[]): GameState {
  let next = state
  state.staff.forEach((member, i) => {
    const old = before[i]
    if (!old) return
    const about = { subjectId: member.id, label: member.name }
    if (member.level > old.level) next = record(next, { kind: 'levelUp', ...about })
    if (member.burnedOut && !old.burnedOut) next = record(next, { kind: 'burnedOut', ...about })
  })
  return next
}

function stepXp(member: StaffMember, dt: number, mods: GameModifiers): StaffMember {
  if (!isWorking(member) || member.level >= MAX_STAFF_LEVEL) return member
  const { xpModifier } = ROLES[member.role]
  const mult = (xpModifier ? mods[xpModifier] : 1) * getPersonModifiers(member).xpMult
  let next: StaffMember = { ...member, xp: member.xp + STAFF_XP_PER_SECOND * mult * dt }
  while (next.level < MAX_STAFF_LEVEL && next.xp >= getXpToNextLevel(next.level)) {
    next = levelUp({ ...next, xp: next.xp - getXpToNextLevel(next.level) })
  }
  return next.level >= MAX_STAFF_LEVEL ? { ...next, xp: 0 } : next
}

function levelUp(member: StaffMember): StaffMember {
  const primary = ARCHETYPES_BY_ID.get(member.archetypeId)?.primarySkill
  const skills = { ...member.skills }
  for (const skill of ROLES[member.role].skills) {
    const gain = skill === primary ? PRIMARY_SKILL_GAIN_PER_LEVEL : SKILL_GAIN_PER_LEVEL
    skills[skill] = growSkill(member, skills[skill] ?? MIN_SKILL, gain)
  }
  return {
    ...member,
    skills,
    level: member.level + 1,
    salaryPerMinute: member.salaryPerMinute * (1 + SALARY_RAISE_PER_LEVEL),
  }
}

function stepBurnout(member: StaffMember, dt: number, mods: GameModifiers): StaffMember {
  if (!isWorking(member)) {
    const burnout = Math.max(0, member.burnout - BURNOUT_RECOVERY_RATE * dt)
    return { ...member, burnout, burnedOut: member.burnedOut && burnout > BURNOUT_RETURN_LEVEL }
  }
  const moraleFactor = 1 + LOW_MORALE_BURNOUT * (1 - member.morale)
  const rate = BURNOUT_RATE * moraleFactor * mods.burnoutRateMult * getPersonModifiers(member).burnoutRateMult
  const burnout = Math.min(1, member.burnout + rate * dt)
  return { ...member, burnout, burnedOut: burnout >= 1 }
}

/** Morale drifts toward a target set by pay, rest, burnout and how nice the office is. */
function stepMorale(member: StaffMember, dt: number, mods: GameModifiers, unpaid: boolean): StaffMember {
  let target = MORALE_TARGET_WORKING - MORALE_BURNOUT_PENALTY * member.burnout + mods.moraleOffset
  target = Math.min(1, Math.max(0, target))
  if (!isWorking(member)) target = MORALE_TARGET_RESTING
  if (unpaid) target = MORALE_TARGET_UNPAID
  return { ...member, morale: member.morale + (target - member.morale) * MORALE_DRIFT_RATE * dt }
}
