import { canBePromoted, getMissing } from '../promotions'
import { PROMOTION_RAISE, PROMOTIONS } from '../../data/promotions'
import { COURSES_BY_ID } from '../../data/courses'
import { getJobSetting } from '../../data/jobSettings'
import { ROLES } from '../../data/roles'
import type { AccountId, GameState, SkillPlan, StaffAssignment, StaffRole, StaffSkill } from '../../types/game'
import { getAccount, getEmployer } from '../accounts'
import { findJobOf } from '../clients'
import { getCourseProblem, startCourse } from '../courses'
import { canTeach, cleanLessons, getTeaching } from '../experience'
import { getMainCompany } from '../factory'
import { hasFocus, holdFocus, withWish } from '../focus'
import { forgetHelp } from '../helping'
import { forgetInfluence } from '../influence'
import type { ItemOwner } from '../items'
import { hasFreeItemSlot, isInUse, putAway, putToUse } from '../items'
import { record } from '../journal'
import { changeKeyPerson, getKeyPersonIn } from '../keyPeople'
import { getMarket } from '../listings'
import { forgetMemories } from '../memories'
import { forgetMistakes } from '../mistakes'
import { countSeatedStaff, getStaffSlots, OFFICE_ACCOUNTS } from '../office'
import { releasePositions } from '../positions'
import { forgetProof } from '../proof'
import { addHunter } from '../rivals'
import { forgetRun } from '../situations'
import { getJobSeekers, startWork } from '../recruits'
import {
  cleanPlan,
  findBranch,
  followPlan,
  forgetBranch,
  getNextSteps,
  getPointsIn,
  getResetCost,
  learnNext,
} from '../skillTree'
import { getBreakError, getSettingError, isValidAssignment } from '../staffMember'
import { isFeatureOn, isOn } from '../switches'
import { isOnTrial, ON_TRIAL } from '../trial'
import { finishJob, ON_LOAN } from './firm'
import type { ActionResult } from './shared'
import { changeFactory, fail, OFF, ok, pay, payFromFirm, updateStaff } from './shared'

/** The people in the office. */

export function hireStaff(state: GameState, candidateId: string): ActionResult {
  const colleague = state.staff.find((member) => member.id === candidateId)
  if (colleague) return fail(`${colleague.name} already works here.`)
  const candidate = getJobSeekers(state).find(({ person }) => person.id === candidateId)?.person
  if (!candidate) return fail('This person is not looking for a job.')
  if (countSeatedStaff(state) >= getStaffSlots(state)) {
    return fail('Every seat is taken. A bigger office has room for more people.')
  }
  const paid = payFromFirm(state, candidate.hireCost, `Not enough cash to hire ${candidate.name}.`)
  if (!paid.ok) return paid
  const next = startWork(paid.state, candidate)
  return ok(record(next, { kind: 'hired', subjectId: candidate.id, label: candidate.name }))
}

/** An intern takes up a way to trade. Everything they have learned and earned stays. */
export function promoteStaff(state: GameState, staffId: string, archetypeId: string): ActionResult {
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member) return fail('This person does not work here.')
  if (!canBePromoted(member)) return fail(`${member.name} cannot be promoted.`)
  if (isOnTrial(state, staffId)) return fail(ON_TRIAL)
  const gate = PROMOTIONS.find(({ to }) => to === archetypeId)
  if (!gate) return fail('There is no such way to trade.')
  const missing = getMissing(member, gate)
  if (missing.length > 0) return fail(`${member.name} still needs ${missing.join(' and ')}.`)
  const salaryPerMinute = Math.round(member.salaryPerMinute * PROMOTION_RAISE)
  return updateStaff(state, staffId, (person) => ({ ...person, archetypeId, salaryPerMinute }))
}

/**
 * Unpaid costs stay on the books, so firing someone does not cancel their wages.
 * The shares a trader bought stay too, and are the player's from then on.
 */
export function fireStaff(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const job = findJobOf(state, staffId)
  const free = job ? finishJob(state, job, 0) : state
  const team = cleanLessons(free.staff.filter(({ id }) => id !== staffId))
  const next = addHunter(releasePositions(forgetHelp({ ...free, staff: team }, staffId), staffId), free.staff.find(({ id }) => id === staffId) ?? member, 'worked')
  return ok(record(forgetRun(forgetMemories(forgetMistakes(forgetProof(forgetInfluence(next, staffId), staffId), staffId), staffId), staffId), { kind: 'left', subjectId: member.id, label: member.name }))
}

/**
 * Puts someone on one thing for good. In the game people choose for themselves, so this is
 * only for tests and the balance tool. See `suggestFocus` for what the player can do.
 */
export function assignStaff(
  state: GameState,
  staffId: string,
  assignment: StaffAssignment,
): ActionResult {
  if (!isValidAssignment(assignment, getMarket(state))) return fail('Unknown assignment.')
  const role = state.staff.find(({ id }) => id === staffId)?.role
  if (role && ROLES[role].isPost) return fail('This job always covers everything.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  return updateStaff(holdFocus(state, staffId), staffId, (member) => ({ ...member, assignment }))
}

/**
 * Lets a person work for another account in the same office, such as the hedge fund.
 * It pays the wage from then on. The shares a trader bought stay where they are.
 */
export function moveStaff(state: GameState, staffId: string, accountId: AccountId): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  if (!OFFICE_ACCOUNTS.includes(member.accountId) || !OFFICE_ACCOUNTS.includes(accountId)) {
    return fail(`${member.name} cannot work there.`)
  }
  if (isOnTrial(state, staffId)) return fail(ON_TRIAL)
  if (!getAccount(state, accountId)) return fail('You do not run a fund yet.')
  if (member.accountId === accountId) return fail(`${member.name} already works there.`)
  return updateStaff(releasePositions(state, staffId), staffId, (m) => ({ ...m, accountId }))
}

/** Share of the cash outside the reserve, plus their own trades, that a trader may invest. 0 = no new purchases. */
/** Asks someone to work on something. They still choose for themselves. Null takes the wish back. */
export function suggestFocus(
  state: GameState,
  staffId: string,
  wish: StaffAssignment | null,
): ActionResult {
  if (!isFeatureOn('ownFocus')) return fail(OFF)
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  if (!hasFocus(member)) return fail(`${member.name} works on everything at once.`)
  if (wish && !isValidAssignment(wish, getMarket(state))) return fail('Unknown assignment.')
  return ok(withWish(state, staffId, wish))
}

export function setTraderBudget(state: GameState, staffId: string, share: number): ActionResult {
  if (!Number.isFinite(share) || share < 0 || share > 1) return fail('Pick between 0% and 100%.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  return updateStaff(state, staffId, (member) => ({
    ...member,
    mandate: { ...member.mandate, budgetShare: share },
  }))
}

/** Lets a trader invest more than they handle well. Their trades get worse with it. */
export function setTraderStretch(state: GameState, staffId: string, stretch: boolean): ActionResult {
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  return updateStaff(state, staffId, (member) => ({
    ...member,
    mandate: { ...member.mandate, stretch },
  }))
}

/** When someone goes for a break without being asked, or everyone for null. 1: never before they burn out. */
export function setBreakAt(state: GameState, staffId: string | null, breakAt: number): ActionResult {
  if (!isFeatureOn('breaks')) return fail(OFF)
  const error = getBreakError(breakAt)
  if (error) return fail(error)
  if (staffId === null) {
    const staff = state.staff.map((member) => ({ ...member, mandate: { ...member.mandate, breakAt: undefined } }))
    return ok({ ...state, breakAt, staff })
  }
  return updateStaff(state, staffId, (member) => ({ ...member, mandate: { ...member.mandate, breakAt } }))
}

/** Where somebody works between the two ends of `jobSettings.ts`, from -1 to 1. */
export function setJobSetting(state: GameState, staffId: string, setting: number): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (member && !getJobSetting(member.role)) return fail('There is nothing to set for this job.')
  const error = getSettingError(setting)
  if (error) return fail(error)
  return updateStaff(state, staffId, (m) => ({ ...m, mandate: { ...m.mandate, setting } }))
}

export function toggleStaffRest(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (member?.burnedOut) return fail(`${member.name} is burned out and has to recover first.`)
  return updateStaff(state, staffId, (m) => ({ ...m, resting: !m.resting }))
}

/** Puts a personal item to use, or back in the drawer. */
export function toggleItem(state: GameState, staffId: string, itemId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const problem = getItemProblem(member, member.name, itemId)
  return problem ? fail(problem) : updateStaff(state, staffId, (m) => flipItem(m, itemId))
}

/** Why someone cannot put an item to use or away. */
function getItemProblem(owner: ItemOwner, name: string, itemId: string): string | null {
  if (!owner.items.includes(itemId)) return `${name} does not have this item.`
  return isInUse(owner, itemId) || hasFreeItemSlot(owner)
    ? null
    : `${name} has no free place for another item.`
}

const flipItem = <T extends ItemOwner>(owner: T, itemId: string): T =>
  isInUse(owner, itemId) ? putAway(owner, itemId) : putToUse(owner, itemId)

/** The same for someone who runs the factory. */
export function toggleKeyItem(
  state: GameState,
  slot: string,
  itemId: string,
  siteId?: number,
): ActionResult {
  const factory = getMainCompany(state)?.company.factory
  const person = factory && getKeyPersonIn(factory, slot, siteId)
  if (!person) return fail('Nobody has this job.')
  const problem = getItemProblem(person, person.name, itemId)
  if (problem) return fail(problem)
  return changeFactory(state, 0, (current) =>
    changeKeyPerson(current, slot, (p) => flipItem(p, itemId), siteId),
  )
}

/** Lets a person teach a colleague, or nobody. A student has one teacher, the latest. */
export function setStudent(
  state: GameState,
  teacherId: string,
  studentId: string | null,
): ActionResult {
  const teacher = state.staff.find(({ id }) => id === teacherId)
  if (!teacher) return fail('Nobody by that name works here.')
  if (studentId === null) return updateStaff(state, teacherId, (m) => ({ ...m, studentId: null }))
  const student = state.staff.find(({ id }) => id === studentId)
  if (!student) return fail('Nobody by that name works here.')
  if (getTeaching(teacher) === 0) return fail(`${teacher.name} cannot teach yet.`)
  if (!canTeach(teacher, student)) {
    return fail(`${teacher.name} can only teach someone with the same job and a lower level.`)
  }
  const staff = state.staff.map((m) => {
    if (m.id === teacherId) return { ...m, studentId }
    return m.studentId === studentId ? { ...m, studentId: null } : m
  })
  return ok({ ...state, staff })
}

/** Pays for a course that makes one skill better. */
export function takeCourse(state: GameState, staffId: string, courseId: string, skill: StaffSkill): ActionResult {
  if (!isFeatureOn('courses') || !isOn('course', courseId)) return fail(OFF)
  const member = state.staff.find(({ id }) => id === staffId)
  const course = COURSES_BY_ID.get(courseId)
  if (!member) return fail('Nobody by that name works here.')
  if (!course) return fail('There is no such course.')
  const problem = getCourseProblem(member, course, skill)
  if (problem) return fail(problem)
  const paid = pay(state, getEmployer(member.accountId), course.cost, 'Not enough cash for this course.')
  return paid.ok ? updateStaff(paid.state, staffId, (m) => startCourse(paid.state, m, course, skill)) : paid
}

/** Learns the next step of a branch. `stepId` picks one at a fork. */
export function learnSkill(
  state: GameState,
  staffId: string,
  branchId: string,
  stepId?: string,
): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const branch = findBranch(member, branchId)
  if (!branch) return fail('Unknown branch.')
  if (getNextSteps(member, branch).length === 0) return fail(`${member.name} has learned all of ${branch.name}.`)
  const learned = learnNext(member, branch, stepId)
  if (!learned) return fail(`${member.name} needs more skill points.`)
  return updateStaff(state, staffId, () => learned)
}

/**
 * Gives the points of a branch back for money. The plan is switched off, because
 * it could spend them on the same branch at once.
 */
export function resetSkillBranch(state: GameState, staffId: string, branchId: string): ActionResult {
  const member = state.staff.find((m) => m.id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  const branch = findBranch(member, branchId)
  if (!branch) return fail('Unknown branch.')
  if (getPointsIn(member, branch) === 0) return fail(`${member.name} has not learned any of ${branch.name}.`)
  const cost = getResetCost(member, branch)
  const paid = pay(state, member.accountId, cost, `Not enough cash to reset ${branch.name}.`)
  if (!paid.ok) return paid
  return updateStaff(paid.state, staffId, (m) => ({ ...forgetBranch(m, branch), skillPlan: [] }))
}

/** Lets a person spend skill points on their own. An empty plan stops it. */
export function setSkillPlan(state: GameState, staffId: string, plan: SkillPlan): ActionResult {
  return updateStaff(state, staffId, (member) =>
    followPlan({ ...member, skillPlan: cleanPlan(plan, member) }),
  )
}

/** Whether people that the player hires from now on spend their skill points on their own. */
export const setNewLearnAlone = (state: GameState, learnAlone: boolean): ActionResult =>
  ok({ ...state, newLearnAlone: learnAlone })

/** Gives everyone of a role the same plan, and all who are hired later. */
export function setRoleSkillPlan(state: GameState, role: StaffRole, plan: SkillPlan): ActionResult {
  const skillPlan = cleanPlan(plan, { role })
  return ok({
    ...state,
    skillPlans: { ...state.skillPlans, [role]: skillPlan },
    staff: state.staff.map((member) =>
      member.role === role ? followPlan({ ...member, skillPlan: cleanPlan(plan, member) }) : member,
    ),
  })
}
