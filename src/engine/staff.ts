import { isFeatureOn } from './switches'
import { MASTERY_GAIN } from '../data/mastery'
import { getReputation } from './firmPath'
import { bandPromotionGate } from './mastery'
import {
  BREAK_RETURN_LEVEL,
  BURNOUT_RATE,
  BURNOUT_RECOVERY_RATE,
  PLANNED_BREAK_END,
  BURNOUT_RETURN_LEVEL,
  LOW_MORALE_BURNOUT,
  MASTER_LEVEL,
  MAX_STAFF_LEVEL,
  MORALE_BURNOUT_PENALTY,
  MORALE_DRIFT_RATE,
  MORALE_TARGET_RESTING,
  MORALE_TARGET_UNPAID,
  MORALE_TARGET_WORKING,
  PRIMARY_SKILL_GAIN_PER_LEVEL,
  SKILL_GAIN_PER_LEVEL,
  STAFF_XP_PER_SECOND,
} from '../data/config'
import { getGuidanceStress } from './guidance'
import { ROLES } from '../data/roles'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { GameModifiers, GameState, StaffMember } from '../types/game'
import { getAccount, getEmployer } from './accounts'
import { getAdviceLessons } from './advice'
import { getBreakRules, isColleagueAway, type BreakRules } from './officeTime'
import { getCareLessons } from './hrTime'
import { getWatchLessons } from './watching'
import { getCoachingOf } from './backing'
import { getStudyTiring } from './courses'
import { runDesk } from './desk'
import { getXpHelp, canTeach, endLessons, getRaise, getSkillGain, getTeaching, getXpToNextLevel } from './experience'
import { record } from './journal'
import { getExtraWork, getGoalMood } from './lifeGoals'
import { haveGoodDay } from './moments'
import { getPersonModifiers } from './person'
import { growSkills } from './potential'
import { findLine, findOutLine } from './skillLines'
import { followPlan } from './skillTree'
import { getSeatXp } from './seating'
import { getBreakAt, isWorking } from './staffMember'

/** XP, levels, skill plans, burnout and morale for everyone, then the day's trading. */
export function processStaff(state: GameState, dt: number, mods: GameModifiers): GameState {
  if (state.staff.length === 0) return state
  const lessons = getLessons(state)
  const rules = getBreakRules(state)
  const cap = bandPromotionGate(getReputation(state))
  const staff = state.staff.map((member) => {
    const unpaid = (getAccount(state, getEmployer(member.accountId))?.upkeep.unpaid ?? 0) > 0
    const learned = followPlan(findOutLine(stepXp(member, dt, mods, lessons.get(member.id) ?? 1, cap)))
    return stepMorale(stepBurnout(state, learned, dt, mods, rules), dt, mods, unpaid, getGoalMood(state, member.id))
  })
  return runDesk(haveGoodDay(endLessons(recordProgress({ ...state, staff }, state.staff))))
}

/**
 * What the XP of each student is multiplied by. Both have to be at work. Whoever sits beside
 * them helps on top, and so do the desk leader, an analyst, the risk officer and the HR manager.
 */
export function getLessons(state: GameState): Map<string, number> {
  const { staff } = state
  const lessons = new Map(
    staff.flatMap((teacher): [string, number][] => {
      const student = teacher.studentId && staff.find(({ id }) => id === teacher.studentId)
      if (!student || !isWorking(teacher) || !canTeach(teacher, student)) return []
      return [[student.id, getTeaching(teacher)]]
    }),
  )
  if (state.office.seats.length === 0 && Object.keys(state.backing.desks).length === 0 && Object.keys(state.attention.people).length === 0) return lessons
  return new Map(
    staff.map((member) => [
      member.id,
      (lessons.get(member.id) ?? 1) + getSeatXp(state, member) - 1 + getCoachingOf(state, member) - 1 + getAdviceLessons(state, member) - 1 + getWatchLessons(state, member) - 1 + getCareLessons(state, member) - 1,
    ]),
  )
}

/** XP, levels and skill plans, and rest for those who need it. For AFK mode, where nobody tires. */
export function learnAtWork(
  state: GameState,
  workSeconds: number,
  restSeconds: number,
  mods: GameModifiers,
): GameState {
  const lessons = getLessons(state)
  const rules = getBreakRules(state)
  const cap = bandPromotionGate(getReputation(state))
  const staff = state.staff.map((member) =>
    isWorking(member)
      ? followPlan(findOutLine(stepXp(member, workSeconds, mods, lessons.get(member.id) ?? 1, cap)))
      : stepBurnout(state, member, restSeconds, mods, rules),
  )
  return recordProgress({ ...state, staff }, state.staff)
}

/** Writes down who reached a new level, found a skill line or burned out in this tick. */
function recordProgress(state: GameState, before: readonly StaffMember[]): GameState {
  let next = state
  state.staff.forEach((member, i) => {
    const old = before[i]
    if (!old) return
    const about = { subjectId: member.id, label: member.name }
    if (member.level > old.level) next = record(next, { kind: 'levelUp', ...about })
    if (member.line && member.line !== old.line) {
      const label = `${member.name}: ${findLine(member)?.name}`
      next = record(next, { kind: 'lineFound', subjectId: member.id, label })
    }
    if (member.burnedOut && !old.burnedOut) next = record(next, { kind: 'burnedOut', ...about })
  })
  return next
}

/** Levels at once, with all that a level brings. For the dev console. */
export function grantLevels(state: GameState, levels: number): GameState {
  const staff = state.staff.map((member) => {
    let next = member
    for (let i = 0; i < levels && next.level < MAX_STAFF_LEVEL; i++) next = levelUp(next)
    return followPlan(findOutLine(next.level >= MAX_STAFF_LEVEL ? { ...next, xp: 0 } : next))
  })
  return recordProgress({ ...state, staff }, state.staff)
}

/** XP per second at work. `lesson` is what teachers and neighbours do for it. */
export function getXpRate(member: StaffMember, mods: GameModifiers, lesson = 1): number {
  const { xpModifier } = ROLES[member.role]
  return STAFF_XP_PER_SECOND * (xpModifier ? getXpHelp(member.level, mods[xpModifier]) : 1) * getPersonModifiers(member).xpMult * (member.room?.xp ?? 1) * lesson
}

function stepXp(member: StaffMember, dt: number, mods: GameModifiers, lesson: number, cap: number): StaffMember {
  if (!isWorking(member) || member.level >= MAX_STAFF_LEVEL) return member
  let next: StaffMember = { ...member, xp: member.xp + getXpRate(member, mods, lesson) * dt }
  while (next.level < cap && next.xp >= getXpToNextLevel(next.level)) {
    next = levelUp({ ...next, xp: next.xp - getXpToNextLevel(next.level) })
  }
  return next.level >= MAX_STAFF_LEVEL ? { ...next, xp: 0 } : next
}

function levelUp(member: StaffMember): StaffMember {
  const primary = ARCHETYPES_BY_ID.get(member.archetypeId)?.primarySkill
  const gains = Object.fromEntries(
    ROLES[member.role].skills.map((skill) => {
      const first = skill === primary ? PRIMARY_SKILL_GAIN_PER_LEVEL : SKILL_GAIN_PER_LEVEL
      const past = member.level >= MASTER_LEVEL && isFeatureOn('mastery')
      return [skill, past ? MASTERY_GAIN[skill === primary ? 'primary' : 'other'] : getSkillGain(first, member.level)]
    }),
  )
  return {
    ...member,
    skills: growSkills(member, member.skills, gains),
    level: member.level + 1,
    salaryPerMinute: member.salaryPerMinute * getRaise(member.level),
  }
}

/** How much closer to a burnout someone at work gets per second, where 1 is burned out. */
export const getBurnoutRate = (member: StaffMember, mods: GameModifiers): number =>
  BURNOUT_RATE *
  (1 + LOW_MORALE_BURNOUT * (1 - member.morale)) *
  mods.burnoutRateMult *
  getPersonModifiers(member).burnoutRateMult *
  (member.support?.tiring ?? 1) *
  (member.room?.tiring ?? 1) *
  getStudyTiring(member.study)

function stepBurnout(state: GameState, member: StaffMember, dt: number, mods: GameModifiers, rules: BreakRules): StaffMember {
  if (!isWorking(member)) {
    const burnout = Math.max(0, member.burnout - BURNOUT_RECOVERY_RATE * rules.recovery * dt)
    const rested = { ...member, burnout, burnedOut: member.burnedOut && burnout > BURNOUT_RETURN_LEVEL }
    return member.onBreak ? { ...rested, onBreak: burnout > BREAK_RETURN_LEVEL || undefined } : rested
  }
  const burnout = Math.min(1, member.burnout + getBurnoutRate(member, mods) * getGuidanceStress(state, member.id) * dt)
  if (burnout >= 1) return { ...member, burnout, burnedOut: true }
  const isWaiting = rules.isPlanned && burnout < PLANNED_BREAK_END && isColleagueAway(state, member)
  return burnout >= Math.min(1, getBreakAt(state, member) + getExtraWork(state, member.id)) && !isWaiting ? { ...member, burnout, onBreak: true } : { ...member, burnout }
}

/** Morale drifts toward a target set by pay, rest, burnout, how nice the office is and what they want from life. */
function stepMorale(member: StaffMember, dt: number, mods: GameModifiers, unpaid: boolean, mood: number): StaffMember {
  let target = MORALE_TARGET_WORKING - MORALE_BURNOUT_PENALTY * member.burnout + mods.moraleOffset + mood
  target = Math.min(1, Math.max(0, target))
  if (!isWorking(member)) target = MORALE_TARGET_RESTING
  if (unpaid) target = MORALE_TARGET_UNPAID
  return { ...member, morale: member.morale + (target - member.morale) * MORALE_DRIFT_RATE * dt }
}
