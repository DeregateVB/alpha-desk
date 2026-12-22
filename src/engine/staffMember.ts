import { ASSETS, ASSETS_BY_ID } from '../data/assets'
import {
  BASE_STAFF_SLOTS,
  BURNOUT_OUTPUT_LOSS,
  MAX_SKILL,
  MIN_MORALE_OUTPUT,
  STARTING_MORALE,
  XP_BASE,
  XP_LEVEL_EXPONENT,
} from '../data/config'
import { ANALYST_SCOPE_WEIGHTS, SCOPE_FOCUS, TRADER_SCOPE_WEIGHTS } from '../data/staff'
import type {
  AssetDefinition,
  GameState,
  StaffAssignment,
  StaffCandidate,
  StaffMember,
  StaffSkill,
} from '../types/game'

/** Facts about one person, shared by the stages, actions, modifiers and UI. */

export function createStaffMember(candidate: StaffCandidate): StaffMember {
  const { hireCost: _hireCost, ...person } = candidate
  const fresh = {
    level: 1,
    xp: 0,
    morale: STARTING_MORALE,
    burnout: 0,
    resting: false,
    burnedOut: false,
    assignment: { scope: 'macro' as const },
    record: { grossAlpha: 0, tradingCosts: 0, salary: 0 },
  }
  return person.role === 'trader'
    ? { ...person, ...fresh, skills: { ...person.skills } }
    : { ...person, ...fresh, skills: { ...person.skills } }
}

/** Later: the office tier's `staffSlots`. */
export const getStaffSlots = (_state: GameState): number => BASE_STAFF_SLOTS

export const isWorking = (member: StaffMember): boolean => !member.resting && !member.burnedOut

/** XP needed to leave `level`. */
export const getXpToNextLevel = (level: number): number => XP_BASE * level ** XP_LEVEL_EXPONENT

/** Share of full output that morale and burnout leave, from 0 to 1. */
export function getOutput(member: StaffMember): number {
  const morale = MIN_MORALE_OUTPUT + (1 - MIN_MORALE_OUTPUT) * member.morale
  return morale * (1 - BURNOUT_OUTPUT_LOSS * member.burnout)
}

/** Skills as shares: 0 to 1. */
export function getSkillEntries(member: StaffMember): [StaffSkill, number][] {
  return (Object.entries(member.skills) as [StaffSkill, number][]).map(([skill, value]) => [
    skill,
    value / MAX_SKILL,
  ])
}

/** How well someone does on their current assignment. About 0 to 1.2. */
export function getEffectiveness(member: StaffMember): number {
  const { scope } = member.assignment
  const weights: Partial<Record<StaffSkill, number>> =
    member.role === 'trader' ? TRADER_SCOPE_WEIGHTS[scope] : ANALYST_SCOPE_WEIGHTS[scope]
  let skill = 0
  for (const [key, value] of getSkillEntries(member)) skill += value * (weights[key] ?? 0)
  return skill * SCOPE_FOCUS[scope] * getOutput(member)
}

export function covers(assignment: StaffAssignment, def: AssetDefinition): boolean {
  switch (assignment.scope) {
    case 'macro':
      return true
    case 'sector':
      return def.sector === assignment.sector
    case 'ticker':
      return def.id === assignment.assetId
  }
}

/** Takes unknown input, because saves are checked with it too. */
export function isValidAssignment(value: unknown): value is StaffAssignment {
  if (typeof value !== 'object' || value === null) return false
  const { scope, sector, assetId } = value as Record<string, unknown>
  if (scope === 'macro') return true
  if (scope === 'sector') return ASSETS.some((def) => def.sector === sector)
  return scope === 'ticker' && typeof assetId === 'string' && ASSETS_BY_ID.has(assetId)
}
