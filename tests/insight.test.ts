import { expect, test } from 'vitest'
import { createTestFactory, createTestPerson, withStaff } from '../balance/setups'
import { INSIGHT_FULL_DAYS, INTERVIEW_INTERVAL_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { getKeyCandidates } from '../src/engine/candidates'
import { TRAITS_BY_ID } from '../src/data/traits'
import { hireKeyPerson } from '../balance/grades'
import { getMainCompany } from '../src/engine/factory'
import { getHiddenWorth, getInsight, getInsightShare, updateInsight } from '../src/engine/insight'
import { getPotentialGuess } from '../src/engine/potential'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'
import { getKnownTraits, getShowDay, getTraitPriceMult } from '../src/engine/traits'
import type { GameState } from '../src/types/game'
import saveV4 from './save-v4.json'
import savedTalks from './saves/hidden-sides-v6.json'

const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))

/** Only what people learn about each other. The market stands still. */
function pass(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) state = updateInsight({ ...state, tick: state.tick + TICKS_PER_DAY })
  return state
}

const talker = { ...createTestPerson('trader', 50), id: 'talker', traits: ['all-talk'] }
const getSecret = () => {
  const trait = TRAITS_BY_ID.get('all-talk')
  if (!trait) throw new Error('No such trait')
  return trait
}

test('a secret shows at work, on its day and not before, and it is news', () => {
  const day = getShowDay(talker, getSecret())
  expect(day).toBeGreaterThan(0)
  expect(day).toBeLessThanOrEqual(INSIGHT_FULL_DAYS)
  const before = pass(withStaff(createInitialState(1), talker), day - 1)
  expect(getStaffTabView(before).members[0]?.traits.traits).toEqual([])
  const after = pass(before, 1)
  expect(getStaffTabView(after).members[0]?.traits.traits[0]?.id).toBe('all-talk')
  expect(after.journal[0]).toMatchObject({ kind: 'flawShown', subjectId: 'talker' })
  expect(pass(after, INSIGHT_FULL_DAYS).journal.filter(({ kind }) => kind === 'flawShown')).toHaveLength(1)
})

test('nobody shows anything while they rest', () => {
  const state = pass(withStaff(createInitialState(1), { ...talker, resting: true }), 50)
  expect(getInsight(state, 'talker')).toBe(0)
})

test('the price does not give a secret away, and a wage is never a secret', () => {
  expect(getTraitPriceMult({ id: 'talker', traits: ['all-talk', 'superstar'] })).toBe(1)
  for (const id of ['a', 'b', 'c', 'd', 'e']) {
    expect(getKnownTraits({ id, traits: ['modest'] })).toHaveLength(1)
  }
})

test('without an HR manager nothing comes out about candidates', () => {
  const state = pass(withStaff(createInitialState(1), talker), 300)
  for (const { person } of getJobSeekers(state)) expect(getInsight(state, person.id)).toBe(0)
})

test('a better HR manager finds out more, and is wrong less often', () => {
  const measure = (skill: number) => {
    let known = 0
    let wrong = 0
    for (let seed = 1; seed <= 12; seed++) {
      const state = pass(withStaff(createInitialState(seed), createTestPerson('hrManager', skill)), 200)
      for (const { person } of getJobSeekers(state)) known += getInsightShare(state, person.id)
      for (const { person } of getJobSeekers(state)) {
        const opinion = state.insight.opinions[person.id]
        if (opinion) wrong += Math.abs(opinion.worth - getHiddenWorth(state, person)) / 12
      }
    }
    return { known, wrong }
  }
  const weak = measure(15)
  const strong = measure(85)
  expect(weak.known).toBeGreaterThan(0)
  expect(strong.known).toBeGreaterThan(weak.known * 1.5)
  expect(strong.wrong).toBeLessThan(weak.wrong)
})

test('who is known well has a narrow guess of the potential, which still holds the truth', () => {
  const person = { ...createTestPerson('trader', 40), potential: { limit: 80, guessAt: 0.5 }, level: 1 }
  const widthOf = (insight: number) => {
    const guess = getPotentialGuess(person, insight)
    if (!guess) throw new Error('No guess')
    expect(guess.low).toBeLessThanOrEqual(80)
    expect(guess.high).toBeGreaterThanOrEqual(80)
    return guess.high - guess.low
  }
  expect(widthOf(0.5)).toBeLessThan(widthOf(0))
  expect(widthOf(1)).toBe(0)
})

test('the hiring manager of a factory finds out about its candidates', () => {
  const start = createTestFactory(1, { industryId: 'car-parts', lines: 2, tierId: 'workshop', managerId: 'manager-omar', budget: 0 })
  const alone = pass(start, 100)
  const main = getMainCompany(alone)
  if (!main) throw new Error('No company')
  expect(Object.keys(alone.insight.opinions)).toHaveLength(0)
  const rich = {
    ...start,
    accounts: { ...start.accounts, [main.id]: { ...start.accounts[main.id]!, cash: 1e8 } },
  }
  const id = getKeyCandidates(rich, 'hiring')[2]?.id ?? ''
  const result = hireKeyPerson(rich, 'hiring', id)
  if (!result.ok) throw new Error(result.error)
  const state = pass(result.state, 20 * INTERVIEW_INTERVAL_DAYS)
  expect(Object.keys(state.insight.opinions).length).toBeGreaterThan(0)
  expect(getInsight(state, id)).toBe(20 * INTERVIEW_INTERVAL_DAYS)
})

test('a save with talks in it loads, and the talks go on', () => {
  const state = migrateSave(savedTalks)
  if (!state) throw new Error('No save')
  expect(state.insight).toMatchObject(savedTalks.insight)
  expect(Object.keys(state.insight.opinions).length).toBeGreaterThan(5)
  // Whom they talk to is up to them, so nobody in particular has to be next.
  const later = pass(state, 200)
  expect(Object.keys(state.insight.opinions).some((id) => getInsight(later, id) > getInsight(state, id))).toBe(true)
})

test('what is known survives a reload, and an old team has no secrets', () => {
  const state = pass(withStaff(createInitialState(3), createTestPerson('hrManager', 60)), 100)
  expect(reload(state)?.insight).toEqual(state.insight)
  const old = migrateSave(saveV4)
  if (!old) throw new Error('No save')
  expect(old.staff.length).toBeGreaterThan(0)
  for (const { id } of old.staff) expect(getInsightShare(old, id)).toBe(1)
})
