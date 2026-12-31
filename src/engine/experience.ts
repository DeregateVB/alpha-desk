import { MASTERY_TEACHING } from '../data/mastery'
import { getMasteryRank } from './mastery'
import { isFeatureOn } from './switches'
import { MENTOR } from '../data/experience'
import { hasReachedLimit } from './potential'
import {
  EARLY_POINT_LEVELS,
  LATE_POINT_INTERVAL,
  MASTER_LEVEL,
  SALARY_RAISE_PER_LEVEL,
  SKILL_GAIN_FADE,
  TICKS_PER_DAY,
  XP_BASE,
  XP_LEVEL_EXPONENT,
} from '../data/config'
import { FEAT_XP, LEVEL_REWARDS, type LevelReward, type MomentId } from '../data/experience'
import { LESSON_BY_LEVEL } from '../data/skillCurves'
import type { FeatId, GameState, StaffMember, StaffRole } from '../types/game'
import { readCurve } from './decision'
import { getPersonModifiers } from './person'

/**
 * Levels, for everyone in the game who has one: what the next one needs, what it brings,
 * and what opens on the way. What a level does is worked out here from the level alone,
 * so the numbers can change at any time without touching a save.
 */

/** XP needed to leave `level`. */
export const getXpToNextLevel = (level: number): number => XP_BASE * level ** XP_LEVEL_EXPONENT

/**
 * How much a skill grows when someone leaves `level`. `first` is the gain of the first
 * step. Later ones bring less and less, so a high skill stays something special.
 */
export const getSkillGain = (first: number, level: number): number =>
  first * level ** -SKILL_GAIN_FADE

/** What the wage is multiplied by when someone leaves `level`. Every raise is the same sum. */
export const getRaise = (level: number): number =>
  (1 + SALARY_RAISE_PER_LEVEL * level) / (1 + SALARY_RAISE_PER_LEVEL * (level - 1))

/** Skill points that someone has got by `level`: one per level at first, then one now and then, and none after 99. */
export const getPointsAt = (level: number): number =>
  Math.min(level, EARLY_POINT_LEVELS) -
  1 +
  Math.max(0, Math.floor((Math.min(level, MASTER_LEVEL) - EARLY_POINT_LEVELS) / LATE_POINT_INTERVAL))

/** The level that brings the next point. Null at the top. */
export function getNextPointLevel(level: number): number | null {
  for (let next = level + 1; next <= MASTER_LEVEL; next++) {
    if (getPointsAt(next) > getPointsAt(level)) return next
  }
  return null
}

// What opens -------------------------------------------------------------------

/** `role` can also be a job in the factory, which only gets what is for everyone. */
export const getRewards = (role: string): LevelReward[] =>
  LEVEL_REWARDS.filter(({ roles }) => !roles || roles.some((known) => known === role)).sort((a, b) => a.level - b.level)

const getOpen = (role: string, level: number): LevelReward[] =>
  getRewards(role).filter((reward) => reward.level <= level)

export const getItemSlots = (role: string, level: number): number =>
  getOpen(role, level).reduce((sum, { itemSlots = 0 }) => sum + itemSlots, 0)

/** The level that brings another place for an item. Null when there is none. */
export const getNextSlotLevel = (role: string, level: number): number | null =>
  getRewards(role).find((reward) => reward.level > level && reward.itemSlots)?.level ?? null

/** How often a special moment happens next to its usual chance. 0 = not open yet. */
export const getMomentFactor = (member: StaffMember, id: MomentId): number =>
  Math.max(0, ...getOpen(member.role, member.level).map(({ moment }) => (moment?.id === id ? moment.chance : 0))) *
  getPersonModifiers(member).momentMult

// XP from what happens ----------------------------------------------------------

export const getXpFeats = (role: StaffRole): FeatId[] =>
  FEAT_XP.flatMap(({ feat, roles }) => (!roles || roles.includes(role) ? feat : []))

/** What is left of help from outside at this level: 1 = all of it. */
export const getLessonShare = (level: number): number => readCurve(LESSON_BY_LEVEL, level)

/** What gear and the office multiply the XP of somebody at this level by. */
export const getXpHelp = (level: number, mult: number): number => 1 + (mult - 1) * getLessonShare(level)

/** What the day taught, from the counts before and after. A count that is new only starts. */
export function getFeatXp(
  role: StaffRole,
  before: StaffMember['feats'],
  after: StaffMember['feats'],
): number {
  return FEAT_XP.reduce((sum, { feat, xp, roles }) => {
    const old = before[feat]
    if (old === undefined || (roles && !roles.includes(role))) return sum
    return sum + xp * Math.max(0, (after[feat] ?? 0) - old)
  }, 0)
}

// Teaching ----------------------------------------------------------------------

/** What this person's student's XP is multiplied by. 0 = cannot teach yet. */
export function getTeaching(member: StaffMember): number {
  // Whoever has learned all they can turns to passing it on, early and well.
  const mentor = isFeatureOn('mentors') && member.level >= MENTOR.level && hasReachedLimit(member) ? MENTOR.teaching : 0
  const own = Math.max(mentor, ...getOpen(member.role, member.level).map(({ teaching = 0 }) => teaching))
  // A master of their subject passes on more than the level alone says.
  const factor = own === 0 ? 0 : own + MASTERY_TEACHING * getMasteryRank(member.skills)
  // Only what is above normal grows, so that a poor teacher never slows anyone down.
  return factor === 0 ? 0 : 1 + (factor - 1) * getPersonModifiers(member).teachingMult
}

export const canTeach = (teacher: StaffMember, student: StaffMember): boolean =>
  teacher.id !== student.id &&
  teacher.role === student.role &&
  teacher.level > student.level &&
  getTeaching(teacher) > 0

/** Lessons end by themselves once the student has caught up or one of them is gone. */
export function endLessons(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !state.staff.some((m) => m.studentId)) return state
  return { ...state, staff: cleanLessons(state.staff) }
}

/** Also for saves: every lesson that is not possible is dropped, and a student has one teacher. */
export function cleanLessons(staff: readonly StaffMember[]): StaffMember[] {
  const taught = new Set<string>()
  return staff.map((teacher) => {
    if (!teacher.studentId) return teacher
    const student = staff.find(({ id }) => id === teacher.studentId)
    if (student && canTeach(teacher, student) && !taught.has(student.id)) {
      taught.add(student.id)
      return teacher
    }
    return { ...teacher, studentId: null }
  })
}
