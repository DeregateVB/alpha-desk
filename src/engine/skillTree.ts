import { RESET_COST_SALARY_MINUTES, USUAL_PLAN_BRANCHES } from '../data/config'
import { ROLES } from '../data/roles'
import { SKILL_TREES } from '../data/skillTrees'
import type { GameState, Learner, SkillBranch, SkillPlan, SkillStep, SkillTree, StaffMember, StaffRole } from '../types/game'
import { getPointsAt } from './experience'
import { hashText } from './rng'
import { findLine, getBookBranches } from './skillLines'

/**
 * Skill points and what can be learned with them. Works for staff and
 * for the people in a factory. Only the learned steps are
 * saved, among the perks of a person. Points follow from the level, so a new or
 * deleted step never leaves a save with wrong points.
 *
 * Learning is the same whoever decides: the player with an action, or a plan
 * through `followPlan`. A CEO in a subsidiary would only need a plan.
 */

/** What the branches of a person follow from. */
type Branching = Pick<Learner, 'role' | 'line'> & Partial<Pick<Learner, 'id' | 'perks'>>

const NO_TREE: SkillTree = { branches: [] }

export const getSkillTree = (role: string): SkillTree => (Object.hasOwn(SKILL_TREES, role) ? SKILL_TREES[role] : undefined) ?? NO_TREE

/** The tree of the job, and the line that the person has found in themselves. */
export const getOwnBranches = (person: Branching): readonly SkillBranch[] => {
  const line = findLine(person)
  const { branches } = getSkillTree(person.role)
  return [...(line ? [...branches, line] : branches), ...getBookBranches(person)]
}

export const findBranch = (person: Branching, branchId: string): SkillBranch | undefined =>
  getOwnBranches(person).find(({ id }) => id === branchId)

/** The steps of a branch in the order they are learned. A stage with several steps is a choice. */
export function getStages({ steps }: SkillBranch): SkillStep[][] {
  const stages: SkillStep[][] = []
  for (const step of steps) {
    const last = stages.at(-1)
    if (step.choice && last?.[0]?.choice === step.choice) last.push(step)
    else stages.push([step])
  }
  return stages
}

/** Every way to learn a whole branch, one for each combination of choices. */
export const getPaths = (branch: SkillBranch): SkillStep[][] =>
  getStages(branch).reduce<SkillStep[][]>(
    (paths, stage) => paths.flatMap((path) => stage.map((step) => [...path, step])),
    [[]],
  )

export const hasLearned = (member: Learner, step: SkillStep): boolean =>
  member.perks.includes(step.id)

/** Points that a person has put into one branch. */
export const getPointsIn = (member: Learner, branch: SkillBranch): number =>
  branch.steps.reduce((sum, step) => sum + (hasLearned(member, step) ? step.cost : 0), 0)

export function getSkillPoints(member: Learner): { free: number; total: number } {
  const branches = getOwnBranches(member)
  const total = branches.length > 0 ? getPointsAt(member.level) + (member.giftedPoints ?? 0) : 0
  const spent = branches.reduce((sum, branch) => sum + getPointsIn(member, branch), 0)
  // Below zero only if a step became more expensive after it was learned.
  return { free: Math.max(0, total - spent), total }
}

/** What can be learned next in a branch. Several steps are a choice, and none means all is done. */
export const getNextSteps = (member: Learner, branch: SkillBranch): SkillStep[] =>
  getStages(branch).find((stage) => !stage.some((step) => hasLearned(member, step))) ?? []

/** Which way a person takes at a fork if nobody tells them. Always the same for one person. */
const pickOwnWay = ({ id }: Learner, stage: readonly SkillStep[]): SkillStep | undefined =>
  stage.length < 2 ? stage[0] : stage[hashText(`${id}:${stage[0]?.choice}`) % stage.length]

/** A branch as this person has learned it, or would without help. For whoever plans for others. */
export const getOwnPath = (member: Learner, branch: SkillBranch): SkillStep[] =>
  getStages(branch).flatMap(
    (stage) => stage.find((step) => hasLearned(member, step)) ?? pickOwnWay(member, stage) ?? [],
  )

/**
 * Undefined when the branch is finished or there are too few points. At a fork, people
 * go their own way unless `stepId` names one.
 */
export function learnNext<T extends Learner>(member: T, branch: SkillBranch, stepId?: string): T | undefined {
  const stage = getNextSteps(member, branch)
  const step = stepId === undefined ? pickOwnWay(member, stage) : stage.find(({ id }) => id === stepId)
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
export const cleanPlan = (raw: unknown, person: Branching): SkillPlan =>
  [...new Set(Array.isArray(raw) ? raw : [])].filter(
    (id): id is string => typeof id === 'string' && findBranch(person, id) !== undefined,
  )

/**
 * What people learn who learn on their own, unless somebody picks other branches. Few of them, because the masteries come last and would otherwise never be reached.
 */
export const getUsualPlan = (person: Pick<Learner, 'role' | 'line'>): SkillPlan => {
  const line = findLine(person)
  const branches = getSkillTree(person.role).branches.slice(0, USUAL_PLAN_BRANCHES)
  return (line ? [...branches, line] : branches).map(({ id }) => id)
}

/**
 * What somebody starts with whom the player hired: their own choice for the role, or the usual
 * plan if new people learn on their own. Empty means that the player spends the points.
 */
export const getFirstPlan = (
  { skillPlans, newLearnAlone }: Pick<GameState, 'skillPlans' | 'newLearnAlone'>,
  role: string,
): SkillPlan => {
  const chosen = isStaffRole(role) ? skillPlans[role] : undefined
  if (chosen && chosen.length > 0) return chosen
  return newLearnAlone ? getUsualPlan({ role, line: null }) : []
}

const isStaffRole = (role: string): role is StaffRole => Object.hasOwn(ROLES, role)

/**
 * Spends points the way the plan says: one branch after the other. Saves up for
 * an expensive step instead of skipping it, and leaves the masteries for last. An
 * empty plan leaves it to the player.
 */
export function followPlan<T extends Learner>(member: T): T {
  let next = member
  const branches = member.skillPlan.flatMap((id) => findBranch(member, id) ?? [])
  for (const mastery of [false, true]) {
    for (const branch of branches) {
      for (;;) {
        const [step] = getNextSteps(next, branch)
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

/** Has points that no plan will spend. While a plan has steps left, points are saved for them. */
export const canLearn = (person: Learner): boolean =>
  !person.skillPlan.some((id) => {
    const branch = findBranch(person, id)
    return branch !== undefined && getNextSteps(person, branch).length > 0
  }) &&
  getOwnBranches(person).some((branch) => learnNext(person, branch) !== undefined)
