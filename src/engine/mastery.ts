import { ERA_LEVEL_CAPS, MASTER_LEVEL, MAX_SKILL, MAX_STAFF_LEVEL } from '../data/config'
import {
  APEX_STAT,
  LEVEL_BAND_UNLOCKS,
  LEVEL_GATES,
  MASTERY_PER_RANK,
  MASTERY_ROOM_PER_LEVEL,
  MASTERY_STEP,
  ROLE_MASTERY_AXIS,
  STAT_OVERFLOW,
  type UnlockKind,
} from '../data/mastery'
import type { PersonModifiers } from '../types/game'
import { isFeatureOn } from './switches'

/**
 * Skills and levels past 99. Nothing here is saved: ranks and unlocks follow from skills and level,
 * and the bonuses go into the same pipeline as every perk (`person.ts`). With the switch `mastery`
 * off, nothing past 99 counts and nothing grows past the born limit.
 */

/** What a skill counts for in the work. The same number up to 99, softer above. */
export function overflowStatCurve(value: number): number {
  if (value <= MAX_SKILL) return value
  if (!isFeatureOn('mastery')) return MAX_SKILL
  const over = value - MAX_SKILL
  return MAX_SKILL + (STAT_OVERFLOW.soft * over) / (over + STAT_OVERFLOW.knee)
}

/** The most any skill counts for in the work: where `overflowStatCurve` levels off. */
export const MOST_WORK_SKILL = MAX_SKILL + STAT_OVERFLOW.soft

/**
 * The most this person can bring to one thought, as skill. 99 for everybody without a skill past 99, so that
 * nothing changes for them; a master gets as far as their best skill counts for.
 */
export function getSkillCeiling({ skills }: { skills: Readonly<Partial<Record<string, number>>> }): number {
  let best = MAX_SKILL
  for (const key in skills) best = Math.max(best, skills[key] ?? 0)
  return overflowStatCurve(best)
}

export const getMasteryRank = (skills: Readonly<Partial<Record<string, number>>> | undefined): number => {
  if (!skills || !isFeatureOn('mastery')) return 0
  let best = 0
  for (const key in skills) best = Math.max(best, skills[key] ?? 0)
  return best < MAX_SKILL + 1 ? 0 : 1 + Math.floor((best - MAX_SKILL - 1) / MASTERY_STEP)
}

/** The first skill that brings this rank. */
export const getRankStart = (rank: number): number => MAX_SKILL + 1 + (rank - 1) * MASTERY_STEP

/** 1 up to 99, 2 up to 199, 3 above. */
export const getStatTier = (value: number): 1 | 2 | 3 => (value < MAX_SKILL + 1 ? 1 : value < APEX_STAT ? 2 : 3)

export const getMasteryRoom = (level: number): number =>
  isFeatureOn('mastery') ? Math.max(0, level - MASTER_LEVEL) * MASTERY_ROOM_PER_LEVEL : 0

/** The bonuses of a rank, and of the job from the third tier on. */
export function getMasteryBonuses(rank: number, apex: boolean, ...axes: readonly (string | undefined)[]): Partial<PersonModifiers>[] {
  if (rank <= 0) return []
  const ranks = Object.fromEntries(
    Object.entries(MASTERY_PER_RANK).map(([key, step]) => [key, 1 + step * rank]),
  ) as Partial<PersonModifiers>
  const axis = apex ? axes.map((id) => (id ? ROLE_MASTERY_AXIS[id] : undefined)).find(Boolean) : undefined
  return axis ? [ranks, axis.modifiers] : [ranks]
}

export const isApex = (skills: Readonly<Partial<Record<string, number>>> | undefined): boolean =>
  !!skills && Object.values(skills).some((value) => (value ?? 0) >= APEX_STAT)

export const getLevelEra = (level: number): string =>
  (ERA_LEVEL_CAPS.find(({ to }) => level <= to) ?? ERA_LEVEL_CAPS[ERA_LEVEL_CAPS.length - 1]!).name

/** What somebody of this job and level has been given by levels past 99. */
export const getLevelBandUnlocks = (role: string, level: number) =>
  isFeatureOn('mastery') ? LEVEL_BAND_UNLOCKS.filter((unlock) => unlock.level <= level && unlock.roles.includes(role)) : []

export function getUnlocked(role: string, level: number, kind: UnlockKind): number {
  if (level <= MASTER_LEVEL) return 0
  return getLevelBandUnlocks(role, level).reduce((sum, unlock) => sum + (unlock.kind === kind ? unlock.amount : 0), 0)
}

export const getNextBandUnlock = (role: string, level: number) =>
  isFeatureOn('mastery') ? LEVEL_BAND_UNLOCKS.find((unlock) => unlock.level > level && unlock.roles.includes(role)) : undefined

/** How far levels can go for a firm with this reputation. */
export const bandPromotionGate = (reputation: number): number =>
  isFeatureOn('mastery')
    ? LEVEL_GATES.reduce((cap, gate) => (reputation >= gate.reputation ? Math.max(cap, gate.levelCap) : cap), 0)
    : MAX_STAFF_LEVEL
