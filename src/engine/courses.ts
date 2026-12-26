import { MAX_SKILL, TICKS_PER_DAY } from '../data/config'
import { COURSES, COURSES_BY_ID, type Course } from '../data/courses'
import { ROLES } from '../data/roles'
import type { GameState, StaffMember, StaffSkill, StudyState } from '../types/game'
import { getAccount, getEmployer } from './accounts'
import { record } from './journal'
import { getPotentialGuess, growSkill } from './potential'
import { SKILL_LABELS } from '../data/staff'
import { isFeatureOn, onlyOn } from './switches'

/**
 * Courses for the staff: money and tiredness now, for a skill later. The player picks the skill,
 * so a course is also a way to shape somebody. People go on working meanwhile.
 * `takeCourse` in `actions/staff.ts` starts one.
 */

/** What someone would learn now, as far as they can grow. Hidden: the player sees `getCourseGain`. */
const learn = (member: StaffMember, course: Course, skill: StaffSkill): number => {
  const value = member.skills[skill] ?? 0
  return growSkill(member, value, getCourseGain(value, course))
}

/** The more someone knows, the less a course teaches. */
export const getCourseGain = (value: number, course: Pick<Course, 'gain'>): number =>
  course.gain * Math.max(0, 1 - value / MAX_SKILL)

/** Why this person cannot take it now, or null. Shared by the action and the screen. */
export function getCourseProblem(member: StaffMember, course: Course, skill: StaffSkill): string | null {
  if (!ROLES[member.role].skills.includes(skill)) return `${member.name} has no use for this skill.`
  if (member.study) return `${member.name} is taking a course already.`
  if (member.courses?.includes(course.id)) return `${member.name} took this course before.`
  // Everyone can see that, so it gives nothing away.
  const guess = getPotentialGuess(member)
  if (guess?.reached && (member.skills[skill] ?? 0) >= guess.high) return `${member.name} cannot get any better at this.`
  return null
}

export const startCourse = (state: GameState, member: StaffMember, course: Course, skill: StaffSkill): StaffMember => ({
  ...member,
  study: { courseId: course.id, skill, endsTick: state.tick + course.days * TICKS_PER_DAY },
})

/** How much faster someone tires because they study. */
export function getStudyTiring(study: StudyState | undefined): number {
  const course = study && isFeatureOn('courses') ? COURSES_BY_ID.get(study.courseId) : undefined
  return course?.tiring ?? 1
}

/** Once per market day: whoever is done knows more. A course that is gone from the game just ends. */
export function runCourses(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !state.staff.some(({ study }) => study && study.endsTick <= state.tick)) return state
  let next = state
  const staff = state.staff.map((member): StaffMember => {
    const { study } = member
    if (!study || study.endsTick > state.tick) return member
    const course = COURSES_BY_ID.get(study.courseId)
    const free = { ...member, study: undefined }
    if (!course) return free
    // Whoever changed the job meanwhile learned it for the other one.
    const isForOtherJob = member.otherJob !== undefined && !ROLES[member.role].skills.includes(study.skill)
    const learner = isForOtherJob ? { ...member, ...member.otherJob } : member
    const value = learn(learner, course, study.skill)
    const skills = { ...learner.skills, [study.skill]: value }
    const gain = Math.round(value - (learner.skills[study.skill] ?? 0))
    next = record(next, {
      kind: 'courseDone',
      subjectId: member.id,
      label: `${member.name}: ${course.name}, ${SKILL_LABELS[study.skill]} +${gain}`,
    })
    return {
      ...free,
      courses: [...(member.courses ?? []), course.id],
      ...(isForOtherJob && member.otherJob ? { otherJob: { ...member.otherJob, skills } } : { skills }),
    }
  })
  return { ...next, staff }
}

// View --------------------------------------------------------------------------------------

export interface CoursesView {
  now: { name: string; skill: string; daysLeft: number; share: number } | null
  /** What can still be taken, the cheapest first. */
  offers: {
    id: string
    name: string
    description: string
    cost: number
    days: number
    tiring: number
    canPay: boolean
    skills: { id: StaffSkill; label: string; value: number; gain: number; problem: string | null }[]
  }[]
  taken: string[]
}

export function getCoursesView(state: GameState, member: StaffMember): CoursesView | null {
  if (!isFeatureOn('courses')) return null
  const { study, courses = [], role, accountId } = member
  const course = study && COURSES_BY_ID.get(study.courseId)
  const cash = getAccount(state, getEmployer(accountId))?.cash ?? 0
  const daysLeft = study ? Math.max(0, (study.endsTick - state.tick) / TICKS_PER_DAY) : 0
  return {
    now: study && course
      ? { name: course.name, skill: SKILL_LABELS[study.skill], daysLeft, share: 1 - daysLeft / course.days }
      : null,
    offers: onlyOn('course', COURSES).filter(({ id }) => !courses.includes(id) && id !== study?.courseId).map((offer) => ({
      ...offer,
      canPay: offer.cost <= cash,
      skills: ROLES[role].skills.map((id) => {
        const value = member.skills[id] ?? 0
        return { id, label: SKILL_LABELS[id], value, gain: getCourseGain(value, offer), problem: getCourseProblem(member, offer, id) }
      }),
    })),
    taken: courses.flatMap((id) => COURSES_BY_ID.get(id)?.name ?? []),
  }
}
