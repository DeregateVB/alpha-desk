import { COURSES, type Course } from '../../src/data/courses'
import { OFFICE_TIERS } from '../../src/data/offices'
import { ARCHETYPES_BY_ID } from '../../src/data/staff'
import { INTERNS } from '../../src/data/traders'
import { getCourseGain } from '../../src/engine/courses'
import { beats, staysWithin } from '../checks'
import { minutesToOffice, worthAfter } from '../firmStartMeasures'
import { hireLike } from '../grades'
import { worth } from '../measures'
import { hirePeople, saveForOffice, serveClients, takeCourses, withHabits } from '../players'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const NEW_FIRM = 10_000
/** A team that has been there for a while, and whom courses should be worth it for. */
const TEAM = { size: 4, level: 20, skill: 45, cash: 1_000_000 }
/** What a firm like that can pay for. */
const TAKEN = COURSES.slice(0, 3)
/** A course may help a new firm or cost it something, but must never decide the game. */
const MOST_CHANGE = 0.35

const usual = [hirePeople(0.3), serveClients(0), saveForOffice(0.7)]

const newFirm = (id: string, label: string, ...habits: Player[]): Variant => ({
  id: `new-${id}`,
  label: `New firm, ${label}`,
  create: (seed) => unwrap(hireLike(createGame(seed, NEW_FIRM), INTERNS[seed % INTERNS.length]?.id ?? '')),
  player: withHabits(...habits, ...usual),
})

/** The same team before and after the courses, because what they bring comes only over hours. */
const team = (id: string, label: string, taken: readonly Course[]): Variant => ({
  id: `team-${id}`,
  label: `${TEAM.size} traders at level ${TEAM.level}, ${label}`,
  create: (seed) =>
    withStaff(
      createGame(seed, TEAM.cash),
      ...Array.from({ length: TEAM.size }, (_, i) => {
        const person = createTestPerson('trader', TEAM.skill)
        const best = ARCHETYPES_BY_ID.get(person.archetypeId)?.primarySkill ?? 'execution'
        const skill = taken.reduce((value, course) => value + getCourseGain(value, course), TEAM.skill)
        return {
          ...person,
          id: `student-${i}`,
          level: TEAM.level,
          skills: { ...person.skills, [best]: skill },
          mandate: { budgetShare: 1 / TEAM.size },
        }
      }),
    ),
})

const none = newFirm('none', 'no courses')
const some = newFirm('some', 'courses for a tenth of the cash', takeCourses(0.1))
const eager = newFirm('eager', 'courses as soon as possible', takeCourses(0.9))
const before = team('before', 'no courses', [])
const after = team('after', `after ${TAKEN.length} courses each`, TAKEN)
const [, office] = OFFICE_TIERS

export const courses: Scenario = {
  id: 'courses',
  question: 'Do courses help a new firm, or come too early for it?',
  setup: `${COURSES.length} courses, for the skill that counts most in the job.`,
  years: 14,
  games: 24,
  variants: [none, some, eager],
  measures: [worthAfter(30), worth, ...(office ? [minutesToOffice(office)] : [])],
  checks: [
    staysWithin(some, worth, NEW_FIRM * (1 - MOST_CHANGE), Infinity, 'A few courses do not ruin a new firm'),
  ],
}

export const coursesTeam: Scenario = {
  id: 'courses-team',
  question: 'Is what people learn in courses worth the money later on?',
  setup: `The courses cost $${TAKEN.reduce((sum, { cost }) => sum + cost, 0).toLocaleString('en-US')} per person, which is not taken off here.`,
  years: 3,
  games: 60,
  variants: [before, after],
  measures: [worth],
  checks: [beats(after, before, worth, 0, 'What people learned in courses earns money')],
}
