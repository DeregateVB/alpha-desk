import { RESET_COST_SALARY_MINUTES } from '../data/config'
import { SKILL_TREES } from '../data/skillTrees'
import type { Learner, SkillBranch, SkillPlan, SkillStep, SkillTree, StaffMember } from '../types/game'
import { getPointsAt } from './experience'

/**
 * Skill points and what can be learned with them. Works for staff and
 * for the people in a factory. Only the learned steps are
 * saved, among the perks of a person. Points follow from the level, so a new or
 * deleted step never leaves a save with wrong points.
 *
 * Learning is the same whoever decides: the player with an action, or a plan
 * through `followPlan`. A CEO in a subsidiary would only need a plan.
 */

const NO_TREE: SkillTree = { branches: [] }

export const getSkillTree = (role: string): SkillTree => (Object.hasOwn(SKILL_TREES, role) ? SKILL_TREES[role] : undefined) ?? NO_TREE

export const findBranch = (role: string, branchId: string): SkillBranch | undefined =>
  getSkillTree(role).branches.find(({ id }) => id === branchId)

export const hasLearned = (member: Learner, step: SkillStep): boolean =>
  member.perks.includes(step.id)

/** Points that a person has put into one branch. */
export const getPointsIn = (member: Learner, branch: SkillBranch): number =>
  branch.steps.reduce((sum, step) => sum + (hasLearned(member, step) ? step.cost : 0), 0)

export function getSkillPoints(member: Learner): { free: number; total: number } {
  const { branches } = getSkillTree(member.role)
  const total = branches.length > 0 ? getPointsAt(member.level) : 0
  const spent = branches.reduce((sum, branch) => sum + getPointsIn(member, branch), 0)
  // Below zero only if a step became more expensive after it was learned.
  return { free: Math.max(0, total - spent), total }
}

/** The steps of a branch are learned in order. Undefined when all are. */
export const getNextStep = (member: Learner, branch: SkillBranch): SkillStep | undefined =>
  branch.steps.find((step) => !hasLearned(member, step))

/** Undefined when the branch is finished or there are too few points. */
export function learnNext<T extends Learner>(member: T, branch: SkillBranch): T | undefined {
  const step = getNextStep(member, branch)
  if (!step || step.cost > getSkillPoints(member).free) return undefined
  return { ...member, perks: [...member.perks, step.id] }
}

/** For staff. Expensive on purpose. Counts the plain wage, so that no perk makes it cheaper. */
export const getResetCost = (member: StaffMember, branch: SkillBranch): number =>
  getPointsIn(member, branch) * RESET_COST_SALARY_MINUTES * member.salaryPerMinute

export const forgetBranch = <T extends Learner>(member: T, branch: SkillBranch): T => ({
  ...member,
  perks: member.perks.filter((id) => !branch.steps.some((step) => step.id === id)),
})

/** Takes unknown input, because saves are checked with it too. */
export const cleanPlan = (raw: unknown, role: string): SkillPlan =>
  [...new Set(Array.isArray(raw) ? raw : [])].filter(
    (id): id is string => typeof id === 'string' && findBranch(role, id) !== undefined,
  )

/**
 * Spends points the way the plan says: one branch after the other. Saves up for
 * an expensive step instead of skipping it, and leaves the masteries for last. An
 * empty plan leaves it to the player.
 */
export function followPlan<T extends Learner>(member: T): T {
  let next = member
  const branches = member.skillPlan.flatMap((id) => findBranch(member.role, id) ?? [])
  for (const mastery of [false, true]) {
    for (const branch of branches) {
      for (;;) {
        const step = getNextStep(next, branch)
        if (!step || (step.isMastery && !mastery)) break
        const learned = learnNext(next, branch)
        // Not enough points yet, so they are saved for this one.
        if (!learned) return next
        next = learned
      }
    }
  }
  return next
}

/** Has points that no plan will spend. */
export const canLearn = (person: Learner): boolean =>
  getSkillTree(person.role).branches.some((branch) => learnNext(person, branch) !== undefined)
