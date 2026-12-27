import { expect, test } from 'vitest'
import { DESK_LOG_LENGTH } from '../src/data/config'
import { ARCHETYPES_BY_ID, STAFF_CANDIDATES } from '../src/data/staff'
import { INTERNS } from '../src/data/traders'
import { APPLICANT_STAY_TICKS, DECENT_LIMIT, FIRST_PEOPLE_LIMIT, MAX_SKILL } from '../src/data/config'
import { getApplicants, getInterns, getModelId, getStory } from '../src/engine/applicants'
import { migrateSave } from '../src/engine/save'
import { setAccount } from '../src/engine/accounts'
import { addAutomationRule, buyAsset, hireStaff, type ActionResult } from '../src/engine/actions'
import { getFreeHolding } from '../src/engine/positions'
import { getSourceModifiers } from '../src/engine/modifiers'
import { getFirstHireView } from '../src/engine/selectors'
import { getJobSeekers } from '../src/engine/recruits'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const isIntern = (id: string) => INTERNS.some((intern) => intern.id === getModelId(id))
const getIntern = (state: GameState) => {
  const [first] = getInterns(state)
  if (!first) throw new Error('No intern')
  return first
}

/** What an older save looks like: shares that the player once bought, and nobody to look after them. */
const withOldShares = (): GameState => unwrap(buyAsset(createInitialState(3), 'kern', 20))

test('a new firm is offered its interns until somebody works for it', () => {
  const state = createInitialState(1)
  const intern = getIntern(state)
  expect(getFirstHireView(state)?.types.flatMap(({ people }) => people.map(({ id }) => id))).toEqual(getInterns(state).map(({ id }) => id))
  expect(getFirstHireView(unwrap(hireStaff(state, intern.id)))).toBeNull()
})

test('every game offers two people for each way to trade, and nobody is left out for good', () => {
  const seen = new Set<string>()
  for (let seed = 1; seed <= 40; seed++) {
    const types = getFirstHireView(createInitialState(seed))?.types ?? []
    expect(types.map(({ people }) => people.length)).toEqual([2, 2])
    for (const { people } of types) for (const { id } of people) seen.add(getModelId(id))
  }
  expect(seen.size).toBe(INTERNS.length)
})

test('a firm without any money still finds an intern', () => {
  const fresh = createInitialState(1)
  const broke = setAccount(fresh, { ...fresh.accounts.firm, cash: 0 })
  for (const { id } of getInterns(broke)) expect(hireStaff(broke, id).ok).toBe(true)
})

test('an intern makes the first trades without the player', () => {
  const state = runDays(unwrap(hireStaff(createInitialState(1), getIntern(createInitialState(1)).id)), 60)
  expect(state.desk.trades.length).toBeGreaterThan(0)
  expect(state.desk.trades.length).toBeLessThanOrEqual(DESK_LOG_LENGTH)
})

test('recruits who come and go are never interns', { tags: 'slow' }, () => {
  const state = runDays(createInitialState(1), 200)
  expect(state.recruits.pool.length).toBeGreaterThan(0)
  expect(state.recruits.pool.some(({ person }) => ARCHETYPES_BY_ID.get(person.archetypeId)?.firstJob || isIntern(person.id))).toBe(false)
})

test('nobody touches old shares while nobody works, and the first trader sells them later', { tags: 'slow' }, () => {
  const alone = runDays(withOldShares(), 30)
  expect(getFreeHolding(alone, alone.accounts.firm, 'kern')?.shares).toBeGreaterThanOrEqual(20)
  const state = runDays(unwrap(hireStaff(alone, getIntern(alone).id)), 600)
  expect(getFreeHolding(state, state.accounts.firm, 'kern')?.shares ?? 0).toBeLessThan(1)
})

test('shares that a rule trades are left to the rule', { tags: 'slow' }, () => {
  const added = unwrap(addAutomationRule(withOldShares(), 'take-profit'))
  const rules = added.automation.rules.map((rule) => ({
    ...rule,
    enabled: true,
    threshold: 1e6,
    target: { scope: 'ticker' as const, assetId: 'kern' },
  }))
  const watched = { ...added, automation: { ...added.automation, rules } }
  const state = runDays(unwrap(hireStaff(watched, getIntern(watched).id)), 600)
  expect(getFreeHolding(state, state.accounts.firm, 'kern')?.shares).toBeGreaterThanOrEqual(20)
})

test('a small team burns out much more slowly, and each new person changes it only a little', () => {
  const speeds = STAFF_CANDIDATES.slice(0, 9).map((_, i) => {
    const staff = STAFF_CANDIDATES.slice(0, i + 1).map((person) => createStaffMember(person))
    return getSourceModifiers({ ...createInitialState(1), staff }, 'closeTeam').burnoutRateMult
  })
  expect(speeds[0]).toBeLessThan(0.3)
  expect(speeds[8]).toBe(1)
  for (const [i, speed] of speeds.slice(1).entries()) {
    const step = speed - (speeds[i] ?? 0)
    expect(step).toBeGreaterThanOrEqual(0)
    expect(step).toBeLessThan(0.2)
  }
})

test('every game has other people, and one intern can always get further, but nobody to the top', () => {
  const games = Array.from({ length: 40 }, (_, seed) => createInitialState(seed + 1))
  const [one, two] = games
  if (!one || !two) throw new Error('No games')
  expect(getApplicants(one)).toEqual(getApplicants({ seed: one.seed, tick: one.tick }))
  const known = new Set(getApplicants(one).map(({ id }) => id))
  expect(getApplicants(two).some(({ id }) => known.has(id))).toBe(false)
  expect(new Set(games.map((game) => getIntern(game).name)).size).toBeGreaterThan(30)
  for (const game of games) {
    expect(Math.max(...getInterns(game).map(({ potential }) => potential?.limit ?? 0))).toBeGreaterThanOrEqual(DECENT_LIMIT)
    expect(Math.max(...getInterns(game).map(({ potential }) => potential?.limit ?? MAX_SKILL))).toBeLessThanOrEqual(FIRST_PEOPLE_LIMIT)
    // Someone else out there can.
    expect(Math.max(...getApplicants(game).map(({ potential }) => potential?.limit ?? 0))).toBeGreaterThan(FIRST_PEOPLE_LIMIT)
    for (const person of getInterns(game)) {
      expect(person.hireCost).toBe(0)
      expect(getStory(person)).not.toBe('')
    }
    for (const person of getApplicants(game)) {
      expect(person.potential?.limit).toBeGreaterThan(Math.max(...Object.values(person.skills)))
    }
  }
})

test('whoever was hired stays the same person after loading', () => {
  const state = createInitialState(4)
  const intern = getIntern(state)
  const hired = unwrap(hireStaff(state, intern.id))
  const loaded = migrateSave(JSON.parse(JSON.stringify(hired)))
  expect(loaded?.staff).toEqual(hired.staff)
  expect(loaded?.staff[0]).toMatchObject({ id: intern.id, name: intern.name, skills: intern.skills, traits: intern.traits })
  expect(hireStaff(hired, intern.id).ok).toBe(false)
})

test('whoever nobody hires moves on, and somebody else of the same kind comes', () => {
  const state = createInitialState(7)
  const later = { ...state, tick: 2 * APPLICANT_STAY_TICKS }
  const [before, after] = [getApplicants(state), getApplicants(later)]
  expect(after.map(({ id }) => getModelId(id))).toEqual(before.map(({ id }) => getModelId(id)))
  expect(after.some(({ id }) => before.some((person) => person.id === id))).toBe(false)
  // Whoever works for the firm stays the same person, and nobody new of their kind comes.
  const hired = before.find(({ hireCost }) => hireCost > 0)
  if (!hired) throw new Error('nobody to hire')
  const seekers = getJobSeekers({ ...later, staff: [createStaffMember(hired)] }).map(({ person }) => getModelId(person.id))
  expect(seekers).not.toContain(getModelId(hired.id))
})

test('names hardly ever repeat', () => {
  const names = [1, 2, 3, 4, 5].flatMap((seed) => getApplicants(createInitialState(seed)).map(({ name }) => name))
  expect(new Set(names).size).toBeGreaterThan(names.length * 0.97)
})
