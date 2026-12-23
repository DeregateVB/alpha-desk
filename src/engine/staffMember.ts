import { ASSET_SECTORS } from '../data/assets'
import {
  BURNOUT_OUTPUT_LOSS,
  DEFAULT_BUDGET_SHARE,
  MAX_SKILL,
  MIN_MORALE_OUTPUT,
  STARTING_MORALE,
  XP_BASE,
  XP_LEVEL_EXPONENT,
} from '../data/config'
import { ROLES } from '../data/roles'
import { SCOPE_FOCUS } from '../data/staff'
import type {
  AccountId,
  AssetDefinition,
  GameState,
  StaffAssignment,
  StaffCandidate,
  StaffMember,
  StaffRole,
  StaffSkill,
} from '../types/game'
import { FIRM_ID } from './accounts'
import type { Market } from './listings'
import { getPersonModifiers } from './person'

/** Facts about one person, shared by the stages, actions, modifiers and UI. */

export function createStaffMember(
  candidate: StaffCandidate,
  accountId: AccountId = FIRM_ID,
): StaffMember {
  const { hireCost: _hireCost, ...person } = candidate
  const fresh = {
    potential: person.potential ?? null,
    accountId,
    traits: person.traits ?? [],
    perks: [],
    items: [],
    feats: {},
    skillPlan: [],
    level: 1,
    xp: 0,
    morale: STARTING_MORALE,
    burnout: 0,
    resting: false,
    burnedOut: false,
    assignment: { scope: 'macro' as const },
    mandate: { budgetShare: DEFAULT_BUDGET_SHARE },
    record: { grossAlpha: 0, tradingCosts: 0, closedTrades: 0, goodTrades: 0, salary: 0 },
  }
  return { ...person, ...fresh, skills: { ...person.skills } }
}

export const isWorking = (member: StaffMember): boolean => !member.resting && !member.burnedOut

/** XP needed to leave `level`. */
export const getXpToNextLevel = (level: number): number => XP_BASE * level ** XP_LEVEL_EXPONENT

/** Output compared with a fresh, delighted person without perks. */
export function getOutput(member: StaffMember): number {
  const morale = MIN_MORALE_OUTPUT + (1 - MIN_MORALE_OUTPUT) * member.morale
  return (
    morale * (1 - BURNOUT_OUTPUT_LOSS * member.burnout) * getPersonModifiers(member).outputMult
  )
}

/** Skills as shares: 0 to 1. */
export function getSkillEntries(member: StaffMember): [StaffSkill, number][] {
  return (Object.entries(member.skills) as [StaffSkill, number][]).map(([skill, value]) => [
    skill,
    value / MAX_SKILL,
  ])
}

/** How well someone does on their current assignment. About 0 to 1.2, without perks. */
export function getEffectiveness(member: StaffMember): number {
  const { scope } = member.assignment
  const weights = ROLES[member.role].scopeWeights[scope]
  let skill = 0
  for (const [key, value] of getSkillEntries(member)) skill += value * (weights[key] ?? 0)
  const focus = SCOPE_FOCUS[scope] * getPersonModifiers(member)[`${scope}FocusMult`]
  return skill * focus * getOutput(member)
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
export function isValidAssignment(value: unknown, market: Market): value is StaffAssignment {
  if (typeof value !== 'object' || value === null) return false
  const { scope, sector, assetId } = value as Record<string, unknown>
  if (scope === 'macro') return true
  if (scope === 'sector') return ASSET_SECTORS.includes(String(sector))
  return scope === 'ticker' && typeof assetId === 'string' && market.byId.has(assetId)
}

/** Who does a job that only one person can do: the best one at work for these accounts. */
export function findPostHolder(
  { staff }: Pick<GameState, 'staff'>,
  role: StaffRole,
  accountIds: readonly AccountId[],
): StaffMember | undefined {
  return staff
    .filter((m) => m.role === role && accountIds.includes(m.accountId) && isWorking(m))
    .sort((a, b) => getEffectiveness(b) - getEffectiveness(a))[0]
}
