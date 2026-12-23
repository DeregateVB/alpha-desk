import { RESET_COST_SALARY_MINUTES, SKILL_POINTS_PER_LEVEL } from '../data/config'
import { SKILL_TREES } from '../data/skillTrees'
import type { SkillBranch, SkillPlan, SkillStep, SkillTree, StaffMember, StaffRole } from '../types/game'

/**
 * Skill points and what can be learned with them. Only the learned steps are
 * saved, among the perks of a person. Points follow from the level, so a new or
 * deleted step never leaves a save with wrong points.
 *
 * Learning is the same whoever decides: the player with an action, or a plan
 * through `followPlan`. A CEO in a subsidiary would only need a plan.
 */

const NO_TREE: SkillTree = { branches: [] }

export const getSkillTree = (role: StaffRole): SkillTree => SKILL_TREES[role] ?? NO_TREE

export const findBranch = (role: StaffRole, branchId: string): SkillBranch | undefined =>
  getSkillTree(role).branches.find(({ id }) => id === branchId)

export const hasLearned = (member: StaffMember, step: SkillStep): boolean =>
  member.perks.includes(step.id)

/** Points that a person has put into one branch. */
export const getPointsIn = (member: StaffMember, branch: SkillBranch): number =>
  branch.steps.reduce((sum, step) => sum + (hasLearned(member, step) ? step.cost : 0), 0)

export function getSkillPoints(member: StaffMember): { free: number; total: number } {
  const { branches } = getSkillTree(member.role)
  const total = branches.length > 0 ? (member.level - 1) * SKILL_POINTS_PER_LEVEL : 0
  const spent = branches.reduce((sum, branch) => sum + getPointsIn(member, branch), 0)
  // Below zero only if a step became more expensive after it was learned.
  return { free: Math.max(0, total - spent), total }
}

/** The steps of a branch are learned in order. Undefined when all are. */
export const getNextStep = (member: StaffMember, branch: SkillBranch): SkillStep | undefined =>
  branch.steps.find((step) => !hasLearned(member, step))

/** Undefined when the branch is finished or there are too few points. */
export function learnNext(member: StaffMember, branch: SkillBranch): StaffMember | undefined {
  const step = getNextStep(member, branch)
  if (!step || step.cost > getSkillPoints(member).free) return undefined
  return { ...member, perks: [...member.perks, step.id] }
}

/** Expensive on purpose. Counts the plain wage, so that no perk makes it cheaper. */
export const getResetCost = (member: StaffMember, branch: SkillBranch): number =>
  getPointsIn(member, branch) * RESET_COST_SALARY_MINUTES * member.salaryPerMinute

export const forgetBranch = (member: StaffMember, branch: SkillBranch): StaffMember => ({
  ...member,
  perks: member.perks.filter((id) => !branch.steps.some((step) => step.id === id)),
})

/** Takes unknown input, because saves are checked with it too. */
export const cleanPlan = (raw: unknown, role: StaffRole): SkillPlan =>
  [...new Set(Array.isArray(raw) ? raw : [])].filter(
    (id): id is string => typeof id === 'string' && findBranch(role, id) !== undefined,
  )

/**
 * Spends points the way the plan says: one branch after the other. Saves up for
 * an expensive step instead of skipping it. An empty plan leaves it to the player.
 */
export function followPlan(member: StaffMember): StaffMember {
  let next = member
  for (const branchId of member.skillPlan) {
    const branch = findBranch(member.role, branchId)
    if (!branch) continue
    for (let learned = learnNext(next, branch); learned; learned = learnNext(next, branch)) {
      next = learned
    }
    if (getNextStep(next, branch)) break
  }
  return next
}
