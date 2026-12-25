import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, unwrap, withStaff } from '../balance/setups'
import { BASE_MODIFIERS } from '../src/engine/modifiers'
import { COURSES } from '../src/data/courses'
import { takeCourse } from '../src/engine/actions'
import { getCourseGain, getCoursesView } from '../src/engine/courses'
import { migrateSave } from '../src/engine/save'
import { getBurnoutRate } from '../src/engine/staff'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember } from '../src/types/game'
import { runDays } from './helpers'

afterEach(() => setSwitchedOff())

const [course, second] = COURSES
if (!course || !second) throw new Error('Not enough courses')

const firm = (change: Partial<StaffMember> = {}): GameState =>
  withStaff(createGame(1, 50_000), { ...createTestPerson('trader', 20), ...change })
const id = firm().staff[0]?.id ?? ''
const person = (state: GameState): StaffMember => {
  const [member] = state.staff
  if (!member) throw new Error('Nobody is there')
  return member
}

test('a course costs money, tires, and makes the picked skill better in the end', { tags: 'slow' }, () => {
  const start = firm()
  const state = unwrap(takeCourse(start, id, course.id, 'quant'))
  expect(state.accounts.firm.cash).toBe(50_000 - course.cost)
  expect(getBurnoutRate(person(state), BASE_MODIFIERS)).toBeGreaterThan(getBurnoutRate(person(start), BASE_MODIFIERS))
  expect(takeCourse(state, id, second.id, 'quant').ok).toBe(false)

  // A save in the middle of it goes on.
  const loaded = migrateSave(JSON.parse(JSON.stringify(runDays(state, 5))))
  if (!loaded?.staff[0]?.study) throw new Error('The course is gone')
  const done = runDays(loaded, course.days)
  expect(person(done).study).toBeUndefined()
  expect(person(done).courses).toEqual([course.id])
  expect(person(done).skills.quant ?? 0).toBeGreaterThan((person(done).skills.macroSense ?? 0) + 2)
  expect(done.journal.some(({ kind }) => kind === 'courseDone')).toBe(true)
  expect(takeCourse(done, id, course.id, 'execution').ok).toBe(false)
  expect(getCoursesView(done, person(done))?.offers.map((offer) => offer.id)).not.toContain(course.id)
})

test('it teaches less the more somebody knows, and never past the potential', { tags: 'slow' }, () => {
  expect(getCourseGain(80, course)).toBeLessThan(getCourseGain(20, course) / 2)
  const limited = firm({ potential: { limit: 21, guessAt: 0.5 } })
  const done = runDays(unwrap(takeCourse(limited, id, second.id, 'quant')), second.days + 1)
  expect(person(done).skills.quant).toBe(21)
})

test('nobody takes one they cannot use or pay for', () => {
  expect(takeCourse(firm(), id, course.id, 'research').ok).toBe(false)
  expect(takeCourse(firm(), id, 'moon', 'quant').ok).toBe(false)
  expect(takeCourse(firm(), 'nobody', course.id, 'quant').ok).toBe(false)
  expect(takeCourse(firm(), id, COURSES.at(-1)?.id ?? '', 'quant').ok).toBe(false)
  setSwitchedOff([`course:${course.id}`])
  expect(takeCourse(firm(), id, course.id, 'quant').ok).toBe(false)
  setSwitchedOff(['feature:courses'])
  expect(getCoursesView(firm(), person(firm()))).toBeNull()
})
