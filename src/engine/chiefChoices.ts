import { getCourseGain } from './courses'
import { COURSES } from '../data/courses'
import { TEAM_EXPERIENCED_SKILL, TEAM_LEVEL_WORTH, TEAM_MEETS } from '../data/config'
import { ROLES } from '../data/roles'
import { TEAM_JOBS } from '../data/teams'
import type { GameState, StaffCandidate, StaffMember, StaffRole, StaffSkill } from '../types/game'
import { sellUnmanaged, fireStaff } from './actions'
import { getCourseProblem } from './courses'
import type { Leanings, Option } from './decision'
import type { Applicant } from './hiring'
import { getSkillLimit } from './potential'
import { meetPerson } from './recruits'
import { onlyOn } from './switches'
import { getBestSkill, getGrowth, getPersonWorth } from './teams'

/**
 * What whoever leads traders can do about their people. The chief of an extra team and the
 * founder of a rival firm use the same, so that all follow the same rules. It only finds the
 * choices, and they decide with their own skill, character and luck.
 */

/** Shares that nobody looks after any more are sold, because nobody else in the house may. */
export function dismiss(state: GameState, member: StaffMember): GameState {
  const gone = fireStaff(state, member.id)
  return gone.ok ? sellUnmanaged(gone.state, member.accountId) : state
}

/** What speaks for somebody with a chief of the right kind. */
export function getLeans(person: StaffCandidate, isExperienced: boolean): Leanings {
  // Somebody who does not care about risks may win or lose a lot.
  const { riskControl } = person.skills
  return {
    young: isExperienced ? -0.4 : getGrowth(person) / 100,
    generous: isExperienced ? 0.5 : -0.2,
    ...(riskControl !== undefined && { bold: (30 - riskControl) / 60 }),
  }
}

/** People whom somebody meets for a job, as long as they can pay them. */
export function meetPeople(
  { rngState, nextId }: { rngState: number; nextId: number },
  prefix: string,
  role: StaffRole,
  limit: number,
): { rngState: number; nextId: number; applicants: Applicant<StaffCandidate>[] } {
  const applicants: Applicant<StaffCandidate>[] = []
  for (let i = 0; i < TEAM_MEETS.beginners + TEAM_MEETS.experienced; i++) {
    const isExperienced = i >= TEAM_MEETS.beginners
    const met = meetPerson(rngState, `${prefix}-${nextId++}`, role, isExperienced ? TEAM_EXPERIENCED_SKILL : undefined)
    rngState = met.rngState
    if (met.person.hireCost > limit) continue
    applicants.push({ person: met.person, skill: getPersonWorth(met.person), leans: getLeans(met.person, isExperienced) })
  }
  return { rngState, nextId, applicants }
}

/** The job that has the fewest people for what it needs. */
export function getMissingRole(people: readonly StaffMember[]): StaffRole | undefined {
  const getFill = ({ role, parts }: (typeof TEAM_JOBS)[number]) => people.filter((member) => member.role === role).length / parts
  return TEAM_JOBS.reduce<(typeof TEAM_JOBS)[number] | undefined>((least, job) => (least && getFill(least) <= getFill(job) ? least : job), undefined)?.role
}

export interface CourseChoice {
  member: StaffMember
  courseId: string
  skill: StaffSkill
  name: string
}

/** What each course would bring to each of them. It follows from how far they can grow, which nobody knows for sure. */
export function findCourses(people: readonly StaffMember[], limit: number): Option<CourseChoice>[] {
  const affordable = onlyOn('course', COURSES).filter(({ cost }) => cost <= limit)
  return people.flatMap((member) =>
    affordable.flatMap((course) =>
      ROLES[member.role].skills.flatMap((skill): Option<CourseChoice>[] => {
        if (getCourseProblem(member, course, skill)) return []
        const value = member.skills[skill] ?? 0
        const gain = Math.min(getSkillLimit(member) - value, getCourseGain(value, course))
        return [{
          choice: { member, courseId: course.id, skill, name: course.name },
          // A skill counts by its part in the job. A course that brings next to nothing is not worth it.
          value: gain * ((ROLES[member.role].scopeWeights.macro[skill] ?? 0) + TEAM_LEVEL_WORTH) - 1,
          scale: 8,
          leans: { young: getGrowth(member) / 100, stars: (getBestSkill(member) - 50) / 50 },
        }]
      }),
    ),
  )
}
