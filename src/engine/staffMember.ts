import { getSkillCeiling, overflowStatCurve } from './mastery'
import { ASSET_SECTORS } from '../data/assets'
import {
  BURNOUT_OUTPUT_LOSS,
  DEFAULT_BREAK_AT,
  DEFAULT_BUDGET_SHARE,
  MAX_SKILL,
  MIN_BREAK_AT,
  MIN_MORALE_OUTPUT,
  STARTING_MORALE,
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
  StaffTaskId,
  StaffSkill,
} from '../types/game'
import { FIRM_ID } from './accounts'
import type { Market } from './listings'
import { getPersonModifiers } from './person'
import { rememberWhile } from './remember'
import { isFeatureOn, isOn } from './switches'
import { canDo } from './staffTasks'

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
    line: null,
    level: 1,
    xp: 0,
    studentId: null,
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

export const isWorking = (member: StaffMember): boolean =>
  !member.resting && !member.burnedOut && !member.onBreak && isOn('role', member.role)

/** Burnout at which they go for a break. 1: only once they are burned out. */
export const getBreakAt = (house: Pick<GameState, 'breakAt'>, { mandate }: Pick<StaffMember, 'mandate'>): number =>
  isFeatureOn('breaks') ? (mandate.breakAt ?? house.breakAt ?? DEFAULT_BREAK_AT) : 1

/** Shared by the action and saves. */
export const getBreakError = (breakAt: number): string | null =>
  breakAt >= MIN_BREAK_AT && breakAt <= 1 ? null : `Pick between ${MIN_BREAK_AT * 100}% and 100%.`

/** Shared by the action and saves. */
export const getSettingError = (setting: number): string | null =>
  setting >= -1 && setting <= 1 ? null : 'Pick something between the two ends.'

/** Output compared with a fresh, delighted person without perks. */
export function getOutput(member: StaffMember): number {
  const morale = MIN_MORALE_OUTPUT + (1 - MIN_MORALE_OUTPUT) * member.morale
  return (
    morale *
    (1 - BURNOUT_OUTPUT_LOSS * member.burnout) *
    getPersonModifiers(member).outputMult *
    (member.support?.output ?? 1) *
    (member.room?.output ?? 1)
  )
}

/** Skills as shares: 0 to 1. */
export function getSkillEntries(member: StaffMember): [StaffSkill, number][] {
  return (Object.entries(member.skills) as [StaffSkill, number][]).map(([skill, value]) => [
    skill,
    overflowStatCurve(value) / MAX_SKILL,
  ])
}

/** How well someone does on their current assignment. About 0 to 1.2, without perks. */
export const getEffectiveness = rememberWhile((member: StaffMember): number => {
  const { scope } = member.assignment
  const weights = ROLES[member.role].scopeWeights[scope]
  let skill = 0
  for (const [key, value] of getSkillEntries(member)) skill += value * (weights[key] ?? 0)
  const focus = SCOPE_FOCUS[scope] * getPersonModifiers(member)[`${scope}FocusMult`]
  return skill * focus * getOutput(member)
})

/**
 * The skill that a person brings to a choice. Nobody gets past 99 with good spirits, perks or
 * gear alone: only a skill past 99 opens the way, as far as it counts (`getSkillCeiling`).
 */
export const getWorkSkill = (member: StaffMember, factor = 1): number =>
  Math.min(getSkillCeiling(member), getEffectiveness(member) * MAX_SKILL * factor)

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
  task: StaffTaskId,
  accountIds: readonly AccountId[],
): StaffMember | undefined {
  const holders = getHolders(staff)
  const key = `${task}:${accountIds.join()}`
  let holder = holders.get(key)
  if (holder === undefined) {
    holder =
      staff
        .filter((m) => canDo(m, task) && accountIds.includes(m.accountId) && isWorking(m))
        .sort((a, b) => getEffectiveness(b) - getEffectiveness(a))[0] ?? null
    holders.set(key, holder)
  }
  return holder ?? undefined
}

/** Everybody asks who leads them, in every tick, so a large firm would search its whole staff for each person. */
const getHolders = rememberWhile((_staff: readonly StaffMember[]) => new Map<string, StaffMember | null>())
