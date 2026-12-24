import { expect, test } from 'vitest'
import { asPerson } from '../balance/grades'
import { GRADE_SKILL_SPREAD } from '../src/data/config'
import { KEY_POSTS } from '../src/data/keyPeople'
import { CEO_GRADES } from '../src/data/management'
import { LEADER_GRADES, REGIONS } from '../src/data/regions'
import { getCeoCandidates, getGradeId, getKeyCandidates, getLeaderLeanings } from '../src/engine/candidates'
import { MANAGER_SLOT } from '../src/engine/keyPeople'
import { getLeaderSlot } from '../src/engine/regions'
import { createInitialState } from '../src/engine/state'

const REGION = REGIONS.at(-1)
if (!REGION) throw new Error('No region')
const LEADER = getLeaderSlot(REGION)
const SLOTS = [MANAGER_SLOT, LEADER, ...KEY_POSTS.map(({ id }) => id)]
const everyone = (seed: number) => {
  const state = createInitialState(seed)
  return [...SLOTS.flatMap((slot) => getKeyCandidates(state, slot)), ...getCeoCandidates(state)]
}

test('every game has other people, who stay the same while it runs', () => {
  const first = everyone(1)
  expect(everyone(1)).toEqual(first)
  const ids = new Set(first.map(({ id }) => id))
  expect(ids.size).toBe(first.length)
  expect(everyone(2).filter(({ id }) => ids.has(id))).toEqual([])
  const names = first.map(({ name }) => name)
  const same = everyone(2).filter(({ name }, i) => names[i] === name)
  expect(same.length).toBeLessThan(3)
})

test('every game has someone of each grade, so nobody starts with only bad ones', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const people = getCeoCandidates(createInitialState(seed))
    expect(people.map(({ id }) => getGradeId(id)).toSorted()).toEqual(CEO_GRADES.map(({ id }) => id).toSorted())
    for (const { id, skill } of people) {
      const grade = CEO_GRADES.find((entry) => entry.id === getGradeId(id))
      expect(Math.abs(skill - (grade?.skill ?? NaN))).toBeLessThanOrEqual(GRADE_SKILL_SPREAD)
    }
  }
})

test('leaders get a character of their own, and those from older saves keep theirs', () => {
  const characters = [1, 2, 3].flatMap((seed) =>
    getKeyCandidates(createInitialState(seed), LEADER).map((person) => JSON.stringify(getLeaderLeanings(person))),
  )
  expect(new Set(characters).size).toBeGreaterThan(10)
  for (const grade of LEADER_GRADES) {
    expect(getLeaderLeanings(asPerson(grade))).toEqual(grade.leanings)
    expect(getLeaderLeanings({ id: `${grade.id}~2` })).toEqual(grade.leanings)
  }
})
