import { afterEach, expect, test } from 'vitest'
import { GOAL_BACKS, TICKS_PER_DAY } from '../src/data/config'
import { COURSES } from '../src/data/courses'
import { LIFE_GOALS } from '../src/data/lifeGoals'
import { STOCKS } from '../src/data/assets'
import { supportGoal } from '../src/engine/actions'
import { getBreakAt } from '../src/engine/staffMember'
import { bringsPoint, getDrive, getGoalLeanings, getExtraWork, getGoalMood, getLifeGoal } from '../src/engine/lifeGoals'
import { LIFE_GOAL_KINDS } from '../src/engine/lifeGoalKinds'
import { runLifeGoals } from '../src/engine/lifeGoalStage'
import { getLifeGoalView } from '../src/engine/lifeGoalView'
import { migrateSave } from '../src/engine/save'
import { setSwitchedOff } from '../src/engine/switches'
import type { DeskTrade, GameState, LifeGoal, LifeGoalId } from '../src/types/game'
import { createPerson, runDays, withStaff } from './helpers'

afterEach(() => setSwitchedOff())

const ID = 'ann'
const ann = createPerson('trader', ID, 50)
const bob = createPerson('trader', 'bob', 50)

const withGoal = (state: GameState, goalId: LifeGoalId, change: Partial<LifeGoal> = {}, id = ID): GameState => ({
  ...state,
  lifeGoals: {
    ...state.lifeGoals,
    people: {
      ...state.lifeGoals.people,
      [id]: {
        goal: { goalId, about: null, aboutName: null, start: 0, value: 0, target: 1, sinceTick: state.tick, endsTick: state.tick + 1000 * TICKS_PER_DAY, why: 'Because', ...change },
        nextTick: 0, reached: 0, mood: null, past: [],
      },
    },
  },
})
const nextDay = (state: GameState): GameState => runLifeGoals({ ...state, tick: state.tick + TICKS_PER_DAY })
const plan = (state: GameState, id = ID) => state.lifeGoals.people[id]
const person = (state: GameState, id = ID) => state.staff.find((member) => member.id === id)
const sale = (state: GameState, profit: number, total = 100): DeskTrade => ({ tick: state.tick + TICKS_PER_DAY, traderId: ID, traderName: ID, assetId: STOCKS[0]?.id ?? '', actionType: 'sell', shares: 1, total, reason: 'spent', profit })
const withSales = (state: GameState, ...profits: number[]): GameState => ({ ...state, desk: { ...state.desk, trades: profits.map((profit) => sale(state, profit)).reverse() } })

test('every goal has a way to count it, and traders and chiefs have several', () => {
  expect(LIFE_GOALS.map(({ id }) => id).sort()).toEqual(Object.keys(LIFE_GOAL_KINDS).sort())
  for (const who of ['trader', 'chief']) expect(LIFE_GOALS.filter((goal) => goal.who === who).length).toBeGreaterThan(1)
})

test('traders find a goal by themselves, tell it, and keep it in a save', () => {
  const state = runDays(withStaff(7, ann, bob, createPerson('analyst', 'cleo', 50)), 400)
  expect(plan(state)?.goal ?? plan(state)?.past[0]).toBeTruthy()
  expect(plan(state, 'cleo')).toBeUndefined()
  expect(state.journal.some(({ kind, subjectId }) => kind === 'goalSet' && subjectId === ID)).toBe(true)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.lifeGoals).toEqual(state.lifeGoals)
})

test('a run of good trades ends with the first bad one', () => {
  const state = withGoal(withStaff(7, ann), 'streak', { value: 3, target: 10 })
  expect(plan(nextDay(withSales(state, 5, 5)))?.goal?.value).toBe(5)
  expect(plan(nextDay(withSales(state, 5, -5, 5)))?.goal?.value).toBe(1)
})

test('reaching a goal brings pride and a skill point, giving up does not', () => {
  const state = withGoal(withStaff(7, ann), 'bigWin', { target: 0.5 })
  const done = nextDay(withSales(state, 60))
  expect(plan(done)).toMatchObject({ goal: null, reached: 1 })
  expect(person(done)?.giftedPoints).toBe(1)
  expect(getGoalMood(done, ID)).toBeGreaterThan(0)
  const late = nextDay(withGoal(state, 'bigWin', { target: 0.5, endsTick: state.tick }))
  expect(plan(late)).toMatchObject({ goal: null, reached: 0 })
  expect(getGoalMood(late, ID)).toBeLessThan(0)
  expect([1, 2, 3, 4, 5, 6].filter(bringsPoint)).toEqual([1, 3, 6])
})

test('a race is only decided at its end', () => {
  const earned = { ...ann, record: { ...ann.record, grossAlpha: 500 } }
  const state = withGoal(withStaff(7, earned, bob), 'rival', { about: 'bob', target: 0 })
  expect(plan(nextDay(state))?.goal?.value).toBe(500)
  expect(plan(nextDay(withGoal(state, 'rival', { about: 'bob', endsTick: state.tick })))?.reached).toBe(1)
  expect(plan(nextDay({ ...state, staff: [earned] }))).toMatchObject({ goal: null, reached: 0, mood: null })
})

test('whoever has saved enough pays for the course alone, and the player can do it for them', () => {
  const [course] = COURSES
  if (!course) throw new Error('No course')
  const about = { about: course.id, aboutName: course.name, target: course.cost }
  const rich = { ...ann, record: { ...ann.record, salary: course.cost * 10 } }
  const state = withGoal(withStaff(7, rich), 'study', about)
  const done = nextDay(state)
  expect(person(done)?.study?.courseId).toBe(course.id)
  expect(done.accounts).toEqual(state.accounts)
  const given = withGoal(withStaff(7, { ...ann, courses: [course.id] }), 'study', about)
  expect(plan(nextDay(given))?.reached).toBe(1)
})

test('a goal pulls at decisions as much as the player lets it, and only two can be backed', () => {
  const start = withGoal(withGoal(withGoal(withStaff(7, ann, bob, createPerson('trader', 'cy', 50)), 'bigWin'), 'earn', {}, 'bob'), 'earn', {}, 'cy')
  const hold = (state: GameState) => getDrive(state, ann).hold ?? 0
  const ask = (state: GameState, id: string, support: 'back' | 'aside' | null) => {
    const result = supportGoal(state, id, support)
    if (!result.ok) throw new Error(result.error)
    return result.state
  }
  expect(hold(start)).toBeGreaterThan(0)
  expect(hold(ask(start, ID, 'back'))).toBeGreaterThan(hold(start))
  const aside = ask(start, ID, 'aside')
  expect(hold(aside)).toBe(0)
  expect(getGoalMood(aside, ID)).toBeLessThan(0)
  expect(ask(aside, ID, null).lifeGoals).toEqual(start.lifeGoals)
  expect(getBreakAt(start, bob) + getExtraWork(start, 'bob')).toBeGreaterThan(getBreakAt(start, bob))
  expect(GOAL_BACKS).toBe(2)
  const two = ask(ask(start, ID, 'back'), 'bob', 'back')
  expect(supportGoal(two, 'cy', 'back').ok).toBe(false)
  expect(getLifeGoalView(two, { ...ann, id: 'cy' })?.now?.backProblem).toBeTruthy()
  expect(plan({ ...nextDay({ ...aside, tick: aside.tick + 900 * TICKS_PER_DAY }) })?.goal).toBeNull()
})

test('without the feature nobody is pulled anywhere', () => {
  const state = withGoal(withStaff(7, ann), 'bigWin')
  setSwitchedOff(['lifeGoal:bigWin'])
  expect(getLifeGoal(state, ID)).toBeNull()
  setSwitchedOff(['feature:lifeGoals'])
  expect(getGoalLeanings(state, ID)).toEqual({})
  expect(getLifeGoalView(state, ann)).toBeNull()
})
