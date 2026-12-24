import { expect, test } from 'vitest'
import { createTestFactory, createTestPerson, withStaff } from '../balance/setups'
import { FIRST_PEOPLE_LIMIT, HELPERS_AT_ONCE, MAX_SKILL, POTENTIAL_FULL_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { POTENTIAL_RANKS } from '../src/data/potentialRanks'
import { getKeyCandidates } from '../src/engine/candidates'
import { getHelpers } from '../src/engine/helpers'
import { updateInsight } from '../src/engine/insight'
import { createKeyPerson, learnForADay } from '../src/engine/keyPeople'
import { getBornPotential, getPotentialRank, getPotentialShare, getTalentSpeed, growSkills, judgePotential } from '../src/engine/potential'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { learnFromOrder } from '../src/engine/startupStage'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'

const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))

/** Only what people learn about each other. The market stands still. */
function pass(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) state = updateInsight({ ...state, tick: state.tick + TICKS_PER_DAY })
  return state
}

const trader = { ...createTestPerson('trader', 30), id: 'gem', potential: { limit: 93, guessAt: 0.5 } }

test('nobody who offers to help on the first day can reach the top, and later ones can', () => {
  const later: number[] = []
  for (let seed = 1; seed <= 200; seed++) {
    const state = createInitialState(seed)
    const first = getHelpers(state)
    expect(first).toHaveLength(HELPERS_AT_ONCE)
    for (const { skill, potential } of first) {
      expect(potential?.limit).toBeLessThanOrEqual(FIRST_PEOPLE_LIMIT)
      expect(potential?.limit).toBeGreaterThanOrEqual(skill)
    }
    later.push(getBornPotential({ id: `someone-${seed}`, skill: 60 }).limit)
  }
  expect(Math.max(...later)).toBeGreaterThan(90)
})

test('nobody in a garage or a factory grows past their limit, and old people have none', () => {
  const [helper] = getHelpers(createInitialState(3))
  if (!helper) throw new Error('No helper')
  const limit = helper.skill + 2
  expect(learnFromOrder({ ...helper, potential: { limit, guessAt: 0 }, order: null, done: 0 }, 1_000).skill).toBeLessThanOrEqual(limit)

  const profile = { id: 'x', name: 'X', skill: 40, salaryAnnual: 1 }
  const grow = (limit: number | null) => {
    let person = createKeyPerson({ ...profile, potential: limit === null ? null : { limit, guessAt: 0 } }, 'manager')
    for (let i = 0; i < 60; i++) person = learnForADay({ ...person, xp: 1e9 })
    return person.skill
  }
  expect(grow(50)).toBe(50)
  expect(grow(null)).toBeGreaterThan(60)
})

test('it takes hours to know somebody, and a good HR manager is faster', () => {
  const start = withStaff(createInitialState(1), trader)
  const after = pass(start, 3_600)
  const share = getPotentialShare(after, 'gem')
  expect(share).toBeCloseTo(3_600 / POTENTIAL_FULL_DAYS)
  expect(share).toBeLessThan(0.35)
  const guess = getStaffTabView(after).members[0]?.potential
  expect(guess?.ranks.length).toBeGreaterThan(1)
  expect(guess?.ranks.map(({ id }) => id)).toContain('S')

  const measure = (skill: number) =>
    getPotentialShare(pass(withStaff(createInitialState(1), trader, createTestPerson('hrManager', skill)), 3_000), 'gem')
  const alone = getPotentialShare(pass(start, 3_000), 'gem')
  expect(measure(15)).toBeGreaterThan(alone)
  expect(measure(90)).toBeGreaterThan(measure(15) * 1.1)
  // Even the best needs more than a few minutes.
  expect(getPotentialShare(pass(withStaff(createInitialState(1), trader, createTestPerson('hrManager', 99)), 300), 'gem')).toBeLessThan(0.2)
})

test('who knows people well is off by less, and nobody changes their mind', () => {
  const getError = (skill: number) => {
    let sum = 0
    for (let i = 0; i < 300; i++) sum += Math.abs(judgePotential('hr', skill, `p${i}`, 60) - 60)
    return sum / 300
  }
  expect(getError(15)).toBeGreaterThan(getError(50) * 1.3)
  expect(getError(50)).toBeGreaterThan(getError(95) * 1.8)
  expect(judgePotential('hr', 30, 'p1', 60)).toBe(judgePotential('hr', 30, 'p1', 60))
})

test('every limit has a rank, from F to S', () => {
  expect(POTENTIAL_RANKS[0]?.from).toBe(0)
  for (const [i, { from }] of POTENTIAL_RANKS.slice(1).entries()) expect(from).toBeGreaterThan(POTENTIAL_RANKS[i]?.from ?? 0)
  expect(getPotentialRank(1).id).toBe('F')
  expect(getPotentialRank(MAX_SKILL).id).toBe('S')
})

test('a save keeps the limits, and one from before keeps what was known', () => {
  const start = withStaff(createTestFactory(1, { industryId: 'car-parts', lines: 2, tierId: 'workshop', managerId: 'manager-omar', budget: 0 }), trader)
  const state = pass(start, 50)
  const loaded = reload(state)
  expect(loaded?.insight).toEqual(state.insight)
  expect(loaded?.companies).toEqual(state.companies)
  for (const person of getKeyCandidates(state, 'manager')) expect(createKeyPerson(person, 'manager').potential).toEqual(getBornPotential(person))

  const { watched: _new, ...insight } = state.insight
  const old = reload({ ...state, insight: { ...insight, days: { gem: 900 } } } as unknown as GameState)
  expect(old && getPotentialShare(old, 'gem')).toBe(1)
})

test('talent learns faster, and what a full skill cannot use goes to the others', () => {
  const withLimit = (limit: number) => ({ potential: { limit, guessAt: 0 } })
  expect(getTalentSpeed(withLimit(95))).toBeGreaterThan(getTalentSpeed(withLimit(60)) * 1.3)
  expect(getTalentSpeed({ potential: null })).toBe(1)
  const gains = { execution: 4, quant: 2 }
  const free = growSkills({ potential: null }, { execution: 50, quant: 20 }, gains)
  expect(free).toEqual({ execution: 54, quant: 22 })
  const speed = getTalentSpeed(withLimit(50))
  const full = growSkills(withLimit(50), { execution: 50, quant: 20 }, gains)
  expect(full.execution).toBe(50)
  expect(full.quant).toBeCloseTo(20 + 6 * speed)
  expect(growSkills(withLimit(50), { execution: 60, quant: 50 }, gains)).toEqual({ execution: 60, quant: 50 })
})

test('a hidden gem is news once, and only when everyone can see it', () => {
  const start = withStaff(createInitialState(1), { ...trader, potential: { limit: 95, guessAt: 1 } })
  const almost = { ...start, insight: { ...start.insight, watched: { gem: POTENTIAL_FULL_DAYS * 0.8 } } }
  expect(pass(almost, 5).journal.some(({ kind }) => kind === 'gemShown')).toBe(false)
  const seen = pass({ ...start, insight: { ...start.insight, watched: { gem: POTENTIAL_FULL_DAYS * 0.8999 } } }, 40)
  expect(seen.journal.filter(({ kind }) => kind === 'gemShown')).toHaveLength(1)
  expect(getStaffTabView(seen).members[0]?.potential?.ranks.map(({ id }) => id)).toEqual(['S'])
})
