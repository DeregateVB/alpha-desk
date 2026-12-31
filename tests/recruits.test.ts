import { SAVE_VERSION } from '../src/engine/state'
import { describe, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import {
  MAX_SKILL,
  MASTER_LEVEL,
  PRIMARY_SKILL_GAIN_PER_LEVEL,
  TICKS_PER_DAY,
} from '../src/data/config'
import { RECRUIT_GROWTH, RECRUIT_HOLD_DAYS, RECRUIT_HOLDS, RECRUIT_POOL_SIZE, RECRUIT_STAY_DAYS } from '../src/data/recruits'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { hireStaff, holdRecruit } from '../src/engine/actions'
import { getKnownTraits } from '../src/engine/traits'
import { getSkillGain } from '../src/engine/experience'
import { getPotentialGuess, growSkill } from '../src/engine/potential'
import { createRecruits, getJobSeekers, updateRecruits } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffCandidate } from '../src/types/game'
import saveV4 from './save-v4.json'

const getBest = (person: StaffCandidate) => Math.max(...Object.values(person.skills))
const getLimit = (person: StaffCandidate) => person.potential?.limit ?? MAX_SKILL
const people = Array.from({ length: 300 }, (_, seed) => createRecruits(seed, 0).pool).flatMap(
  (pool) => pool.map(({ person }) => person),
)

/** Only the days pass, so many of them are quick. */
function passDays(state: GameState, days: number): GameState {
  for (let i = 0; i < days; i++) state = updateRecruits({ ...state, tick: state.tick + TICKS_PER_DAY })
  return state
}

test('everyone can reach their potential, and gems are rare', () => {
  let growth = 0
  for (let level = 1; level < MASTER_LEVEL; level++) growth += getSkillGain(PRIMARY_SKILL_GAIN_PER_LEVEL, level)
  expect(RECRUIT_GROWTH.max).toBeLessThanOrEqual(growth)
  for (const person of [...people, ...STAFF_CANDIDATES]) {
    const reachable = getBest(person) + growth
    expect(getLimit(person)).toBeGreaterThan(getBest(person))
    expect(getLimit(person)).toBeLessThanOrEqual(Math.min(MAX_SKILL, reachable))
  }
  const gems = people.filter((person) => getLimit(person) >= 80).length / people.length
  expect(gems).toBeGreaterThan(0.03)
  expect(gems).toBeLessThan(0.2)
})

test('the guess always holds the truth and only gets narrower', () => {
  for (const person of [...people, ...STAFF_CANDIDATES]) {
    let last = { low: 0, high: MAX_SKILL }
    for (let share = 0; share <= 1; share += 0.05) {
      const guess = getPotentialGuess(person, share > 0.99 ? 1 : share)
      if (!guess) throw new Error('No guess')
      expect(guess.low).toBeLessThanOrEqual(getLimit(person))
      expect(guess.high).toBeGreaterThanOrEqual(getLimit(person))
      expect(guess.low).toBeGreaterThanOrEqual(last.low)
      expect(guess.high).toBeLessThanOrEqual(last.high)
      last = guess
    }
    expect(getPotentialGuess(person, 1)).toMatchObject({ low: getLimit(person), high: getLimit(person) })
  }
})

test('the price follows only from what everyone can see', () => {
  const prices = new Map<string, number>()
  for (const person of people) {
    const seen = `${getBest(person)} ${getKnownTraits(person).map(({ id }) => id).sort()}`
    expect(person.hireCost).toBe(prices.get(seen) ?? person.hireCost)
    prices.set(seen, person.hireCost)
  }
})

test('skills stop at the limit, but are never taken away', () => {
  const person = { skills: {}, potential: { limit: 60, guessAt: 0 } }
  expect(growSkill(person, 50, 6)).toBe(56)
  expect(growSkill(person, 58, 6)).toBe(60)
  expect(growSkill(person, 70, 6)).toBe(70)
  expect(growSkill({}, 97, 6)).toBe(MAX_SKILL)
})

test('recruits come and go, and never use an id twice', () => {
  let state = createInitialState(3)
  const market = state.rngState
  const seen = new Map<string, string>()
  for (let day = 0; day < 2000; day++) {
    state = passDays(state, 1)
    expect(state.recruits.pool.length).toBeLessThanOrEqual(RECRUIT_POOL_SIZE)
    for (const { person, leavesTick } of state.recruits.pool) {
      expect(leavesTick).toBeGreaterThan(state.tick)
      const known = JSON.stringify(person)
      expect(seen.get(person.id) ?? known).toBe(known)
      seen.set(person.id, known)
    }
  }
  expect(seen.size).toBeGreaterThan((2000 / RECRUIT_STAY_DAYS.max) * RECRUIT_POOL_SIZE * 0.6)
  // The market's own random numbers are untouched.
  expect(state.rngState).toBe(market)
})

test('a hired recruit leaves the pool, survives a reload and shows only a guess', () => {
  const state = createInitialState(5)
  const recruit = state.recruits.pool[0]?.person
  if (!recruit) throw new Error('Nobody here')
  const hired = hireStaff(state, recruit.id)
  if (!hired.ok) throw new Error(hired.error)
  expect(hired.state.staff[0]?.potential).toEqual(recruit.potential)
  expect(getJobSeekers(hired.state).some(({ person }) => person.id === recruit.id)).toBe(false)
  expect(hireStaff(hired.state, recruit.id).ok).toBe(false)
  expect(migrateSave(JSON.parse(JSON.stringify(hired.state)))).toEqual(hired.state)

  const view = getStaffTabView(hired.state)
  for (const shown of [...view.members, ...view.candidates]) {
    expect(Object.keys(shown.potential ?? {}).sort()).toEqual(['high', 'low', 'opinion', 'ranks', 'reached'])
  }
})

test('a team from an old save keeps growing without a limit', () => {
  const state = migrateSave(saveV4)
  expect(state?.staff.length).toBeGreaterThan(0)
  for (const member of state?.staff ?? []) expect(member.potential).toBeNull()
  expect(state?.recruits.pool).toHaveLength(RECRUIT_POOL_SIZE)
})

test('an HR manager invites people who can become more, and a good one does it better', () => {
  // With fewer, chance is larger than what a weak manager does.
  const GAMES = 80
  const invite = (skill?: number) => {
    let total = 0
    for (let seed = 1; seed <= GAMES; seed++) {
      const state = createInitialState(seed)
      const team = skill ? [createTestPerson('hrManager', skill)] : []
      const later = passDays(withStaff(state, ...team), 1_500)
      for (const { person } of later.recruits.pool) total += getLimit(person)
    }
    return total / GAMES / RECRUIT_POOL_SIZE
  }
  const [alone, weak, best] = [invite(), invite(25), invite(90)]
  expect(weak).toBeGreaterThan(alone)
  expect(best).toBeGreaterThan(weak)
  // Great people must stay something to look for.
  expect(best).toBeLessThan(alone + 20)
})

describe('asking a recruit to wait', () => {
  const hr = (skill: number) => createTestPerson('hrManager', skill)
  const first = (state: GameState) => state.recruits.pool[0]!
  const hold = (state: GameState, id = first(state).person.id) => {
    const result = holdRecruit(state, id)
    if (!result.ok) throw new Error(result.error)
    return result.state
  }

  test('needs an HR manager at work, and a better one gets more time', () => {
    const alone = withStaff(createInitialState(4), createTestPerson('trader', 50))
    expect(holdRecruit(alone, first(alone).person.id).ok).toBe(false)
    const waits = [10, 90].map((skill) => {
      const state = withStaff(createInitialState(4), hr(skill))
      return (first(hold(state)).leavesTick - first(state).leavesTick) / TICKS_PER_DAY
    })
    expect(waits[0]).toBeGreaterThanOrEqual(RECRUIT_HOLD_DAYS.min)
    expect(waits[1]).toBeGreaterThan(waits[0]!)
    expect(waits[1]).toBeLessThanOrEqual(RECRUIT_HOLD_DAYS.max)
    const resting = withStaff(createInitialState(4), { ...hr(50), resting: true })
    expect(holdRecruit(resting, first(resting).person.id).ok).toBe(false)
  })

  test('works once for each, for a few at a time, and they stay and leave as they said', () => {
    const start = withStaff(createInitialState(4), hr(50))
    const ids = start.recruits.pool.map(({ person }) => person.id)
    const held = ids.slice(0, RECRUIT_HOLDS).reduce(hold, start)
    expect(held.recruits.pool).toHaveLength(ids.length)
    expect(holdRecruit(held, ids[0]!)).toMatchObject({ ok: false })
    expect(holdRecruit(held, ids[RECRUIT_HOLDS]!)).toMatchObject({ ok: false })
    expect(holdRecruit(held, 'nobody')).toMatchObject({ ok: false })
    const isThere = (state: GameState) => state.recruits.pool.some(({ person }) => person.id === ids[0])
    const usual = (first(start).leavesTick - start.tick) / TICKS_PER_DAY
    expect(isThere(passDays(start, usual))).toBe(false)
    expect(isThere(passDays(held, usual))).toBe(true)
    expect(isThere(passDays(held, usual + RECRUIT_HOLD_DAYS.max))).toBe(false)
    expect(getStaffTabView(held).candidates.find(({ id }) => id === ids[0])?.hold?.problem).toBeTruthy()
  })

  test('is kept in a save of the same version, and an old one has nobody who waits', () => {
    const held = hold(withStaff(createInitialState(4), hr(50)))
    const saved = JSON.parse(JSON.stringify(held))
    expect(saved.saveVersion).toBe(SAVE_VERSION)
    expect(migrateSave(saved)?.recruits.pool).toEqual(held.recruits.pool)
    delete saved.recruits.pool[0].isHeld
    expect(migrateSave(saved)?.recruits.pool[0]).not.toHaveProperty('isHeld')
  })
})
