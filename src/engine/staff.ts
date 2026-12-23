import {
  BURNOUT_RATE,
  BURNOUT_RECOVERY_RATE,
  BURNOUT_RETURN_LEVEL,
  LOW_MORALE_BURNOUT,
  MAX_SKILL,
  MAX_STAFF_LEVEL,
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
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { GameModifiers, GameState, StaffMember } from '../types/game'
import { getAccount } from './accounts'
import { runDesk } from './desk'
import { record } from './journal'
import { getXpToNextLevel, isWorking } from './staffMember'

/** XP, levels, burnout and morale for everyone, then the day's trading. */
export function processStaff(state: GameState, dt: number, mods: GameModifiers): GameState {
  if (state.staff.length === 0) return state
  const staff = state.staff.map((member) => {
    const unpaid = (getAccount(state, member.accountId)?.upkeep.unpaid ?? 0) > 0
    return stepMorale(stepBurnout(stepXp(member, dt, mods), dt, mods), dt, unpaid)
  })
  return runDesk(recordProgress({ ...state, staff }, state.staff), mods)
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
  const mult = member.role === 'trader' ? mods.traderXpMult : mods.analystXpMult
  let next: StaffMember = { ...member, xp: member.xp + STAFF_XP_PER_SECOND * mult * dt }
  while (next.level < MAX_STAFF_LEVEL && next.xp >= getXpToNextLevel(next.level)) {
    next = levelUp({ ...next, xp: next.xp - getXpToNextLevel(next.level) })
  }
  return next.level >= MAX_STAFF_LEVEL ? { ...next, xp: 0 } : next
}

function levelUp(member: StaffMember): StaffMember {
  const primary = ARCHETYPES_BY_ID.get(member.archetypeId)?.primarySkill
  const raised = {
    level: member.level + 1,
    salaryPerMinute: member.salaryPerMinute * (1 + SALARY_RAISE_PER_LEVEL),
  }
  return member.role === 'trader'
    ? { ...member, ...raised, skills: growSkills(member.skills, primary) }
    : { ...member, ...raised, skills: growSkills(member.skills, primary) }
}

function growSkills<K extends string>(
  skills: Record<K, number>,
  primary: string | undefined,
): Record<K, number> {
  const next = { ...skills }
  for (const key of Object.keys(skills) as K[]) {
    const gain = key === primary ? PRIMARY_SKILL_GAIN_PER_LEVEL : SKILL_GAIN_PER_LEVEL
    next[key] = Math.min(MAX_SKILL, skills[key] + gain)
  }
  return next
}

function stepBurnout(member: StaffMember, dt: number, mods: GameModifiers): StaffMember {
  if (!isWorking(member)) {
    const burnout = Math.max(0, member.burnout - BURNOUT_RECOVERY_RATE * dt)
    return { ...member, burnout, burnedOut: member.burnedOut && burnout > BURNOUT_RETURN_LEVEL }
  }
  const moraleFactor = 1 + LOW_MORALE_BURNOUT * (1 - member.morale)
  const rate = BURNOUT_RATE * moraleFactor * mods.burnoutRateMult
  const burnout = Math.min(1, member.burnout + rate * dt)
  return { ...member, burnout, burnedOut: burnout >= 1 }
}

/** Morale drifts toward a target set by pay, rest and burnout. */
function stepMorale(member: StaffMember, dt: number, unpaid: boolean): StaffMember {
  let target = MORALE_TARGET_WORKING - MORALE_BURNOUT_PENALTY * member.burnout
  if (!isWorking(member)) target = MORALE_TARGET_RESTING
  if (unpaid) target = MORALE_TARGET_UNPAID
  return { ...member, morale: member.morale + (target - member.morale) * MORALE_DRIFT_RATE * dt }
}
