import { afterEach, describe, expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { getSettingLeanings, JOB_SETTINGS } from '../src/data/jobSettings'
import { ROLES } from '../src/data/roles'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { fireStaff, setJobSetting } from '../src/engine/actions'
import { getAttention, getBackingEffects, getCoachingOf, getLeadersShare, splitMoney, weigh } from '../src/engine/backing'
import { backTraders } from '../src/engine/backingStage'
import { getLeaderView } from '../src/engine/backingView'
import { getTraderBudget } from '../src/engine/desk'
import { chooseWhom, type Candidate } from '../src/engine/helping'
import { getNature } from '../src/engine/person'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

function createPerson(role: StaffRole, skill: number, id: string = role): StaffMember {
  const model = STAFF_CANDIDATES.find((candidate) => candidate.role === role)!
  const skills = Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill]))
  return createStaffMember({ ...model, id, name: id, skills, traits: [], salaryPerMinute: 0 })
}

const TEAM = [createPerson('trader', 20, 'weak'), createPerson('trader', 40, 'fair'), createPerson('trader', 60, 'good'), createPerson('trader', 80, 'best')]

function createDesk(skill = 99, setting = 0, team = TEAM, seed = 1): GameState {
  const state = createInitialState(seed)
  const leader = createPerson('deskLeader', skill)
  const firm = { ...state.accounts.firm, cash: 40_000 }
  return { ...state, accounts: { ...state.accounts, firm }, staff: [...team, { ...leader, mandate: { ...leader.mandate, setting } }] }
}

/** Only the leader works, for so many looks at the desk. */
function look(state: GameState, times = 30): GameState {
  for (let i = 0; i < times; i++) {
    const at = Math.max(state.tick + TICKS_PER_DAY, state.backing.desks.firm?.nextTick ?? 0)
    state = backTraders({ ...state, tick: at })
  }
  return state
}

const units = (state: GameState, id: string): number => state.backing.desks.firm?.traders[id]?.units ?? 0
const find = (state: GameState, id: string): StaffMember => state.staff.find((member) => member.id === id)!
const spread = (state: GameState): number => Object.keys(state.backing.desks.firm?.traders ?? {}).length

describe('the split', () => {
  test('never hands out more than there is, and more weight means more money', () => {
    const none = splitMoney(10_000, TEAM, () => 0, 1)
    const backed = splitMoney(10_000, TEAM, (id) => (id === 'best' ? 4 : 0), 1)
    for (const split of [none, backed]) expect(split.reduce((sum, money) => sum + money, 0)).toBeLessThanOrEqual(10_000)
    // All of them have the same budget, so they get the same.
    expect(none[0]).toBeCloseTo(none[3]!, 0)
    expect(backed[3]!).toBeGreaterThan(none[3]!)
    expect(backed[0]!).toBeLessThan(none[0]!)
  })

  test('leaves the word of the player alone', () => {
    expect(weigh(0, 5)).toBe(0)
    expect(weigh(1, 5)).toBe(1)
    expect(weigh(0.5, 1)).toBe(0.5)
    expect(weigh(0.5, 3)).toBeCloseTo(0.75)
  })

  test('without a leader everything is as it was', () => {
    const state = { ...createDesk(), staff: TEAM }
    expect(look(state, 3).backing).toEqual(state.backing)
    expect(getBackingEffects(state, TEAM[0]!)).toEqual({ weight: 1, book: 1 })
  })
})

describe('a leader', () => {
  test('gives away all of their attention, and backing means money and lessons', () => {
    const before = createDesk()
    const after = look(before)
    const given = Object.values(after.backing.desks.firm!.traders).reduce((sum, { units: parts }) => sum + parts, 0)
    expect(given).toBe(getAttention(find(after, 'deskLeader')))
    const [star] = Object.entries(after.backing.desks.firm!.traders).sort(([, a], [, b]) => b.units - a.units)[0]!
    expect(getTraderBudget(after, find(after, star)).limit).toBeGreaterThan(getTraderBudget(before, find(before, star)).limit)
    expect(getCoachingOf(after, find(after, star))).toBeGreaterThan(1)
    expect(getLeadersShare(after, find(after, star))).toBeGreaterThan(0)
  })

  test('leans toward what the player sets', () => {
    const [stars, usual, even] = [1, 0, -1].map((setting) => look(createDesk(90, setting)))
    expect(spread(usual!)).toBeGreaterThan(1)
    expect(spread(stars!)).toBeLessThan(spread(even!))
    expect(units(stars!, 'weak')).toBeLessThan(units(even!, 'weak'))
  })

  test('is wrong more often with less skill', () => {
    const countBest = (skill: number) =>
      [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + units(look(createDesk(skill, 0, TEAM, seed), 12), 'best'), 0)
    expect(countBest(95)).toBeGreaterThan(countBest(5))
  })

  test('takes everything back from someone who is away', () => {
    const state = look(createDesk(95, 1))
    expect(units(state, 'best')).toBeGreaterThan(0)
    const staff = state.staff.map((member) => (member.id === 'best' ? { ...member, resting: true } : member))
    const after = look({ ...state, staff }, 1)
    expect(units(after, 'best')).toBe(0)
    expect(spread(after)).toBeGreaterThan(0)
  })

  test('does nothing while away or switched off', () => {
    const state = look(createDesk())
    const away = { ...state, staff: state.staff.map((m) => (m.role === 'deskLeader' ? { ...m, resting: true } : m)) }
    const limits = (s: GameState) => s.staff.filter(({ role }) => role === 'trader').map((m) => getTraderBudget(s, m).limit)
    const without = limits({ ...state, staff: TEAM })
    expect(limits(away)).toEqual(without)
    setSwitchedOff(['feature:deskLeaders'])
    expect(limits(state)).toEqual(without)
  })

  test('applies only once there is somebody to lead', () => {
    const count = (staff: StaffMember[]) =>
      getJobSeekers({ ...createInitialState(1), staff }).filter(({ person }) => person.role === 'deskLeader').length
    expect(count(TEAM.slice(0, (ROLES.deskLeader.fromTeam ?? 0) - 1))).toBe(0)
    expect(count(TEAM)).toBeGreaterThan(0)
  })

  test('shows everyone on the desk', () => {
    const state = look(createDesk())
    const view = getLeaderView(state, find(state, 'deskLeader'))!
    expect(view.traders.map(({ id }) => id).sort()).toEqual(TEAM.map(({ id }) => id).sort())
    expect(view.traders.reduce((sum, trader) => sum + trader.units, view.free)).toBe(view.attention)
    expect(getLeaderView(state, find(state, 'best'))).toBeNull()
  })
})

test('whoever shares looks after those with little', () => {
  const people: Candidate[] = [
    { id: 'star', value: 10, quality: 9, helped: 3, isKnown: true },
    { id: 'quiet', value: 8, quality: 3, helped: 0, isKnown: true },
  ]
  const pick = (stars: number) => chooseWhom(1, people, 99, { stars }).picked
  expect(pick(1)).toEqual({ id: 'star', reason: 'stars' })
  expect(pick(-1)?.id).toBe('quiet')
})

describe('the setting of a job', () => {
  test('is a leaning, and only for jobs that have one', () => {
    const state = createDesk()
    const set = setJobSetting(state, 'deskLeader', -0.5)
    expect(set.ok && getNature(find(set.state, 'deskLeader')).stars).toBeCloseTo((getNature(find(state, 'deskLeader')).stars ?? 0) - 0.5)
    expect(setJobSetting(state, 'deskLeader', 2).ok).toBe(false)
    expect(getSettingLeanings('trader', -1).run).toBeLessThan(0)
    expect(getSettingLeanings('nobody', 1)).toEqual({})
    for (const { role } of JOB_SETTINGS) expect(ROLES).toHaveProperty(role)
  })

  test('is saved with everything else, and a broken save still loads', () => {
    const played = runDays(createDesk(60, 0.75), 120)
    expect(findBrokenNumbers(played)).toEqual([])
    const loaded = migrateSave(JSON.parse(JSON.stringify(played)))!
    expect(loaded.backing).toEqual(played.backing)
    expect(find(loaded, 'deskLeader').mandate.setting).toBe(0.75)
    const broken = JSON.parse(JSON.stringify(played))
    broken.backing = { rngState: 'x', desks: { nowhere: {}, firm: { nextTick: null, traders: { gone: { units: 3 }, best: { units: -1 } } } } }
    broken.staff.at(-1).mandate.setting = 7
    const mended = migrateSave(broken)!
    expect(mended.backing.desks).toEqual({ firm: { nextTick: 0, traders: {} } })
    expect(find(mended, 'deskLeader').mandate.setting).toBeUndefined()
  })
})

describe('people who are not on the desk', () => {
  const toJson = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState
  const after = look(createDesk())
  const [star] = Object.keys(after.backing.desks.firm!.traders)

  test('a load changes nothing about someone who works elsewhere for a while', () => {
    const away = { ...after, staff: after.staff.map((m) => (m.id === star ? { ...m, accountId: 'client-1' } : m)) }
    const saved = toJson(away)
    expect(migrateSave(saved)?.backing).toEqual(toJson(away).backing)
  })

  test('whoever is fired is forgotten at once', () => {
    const fired = fireStaff(after, star!)
    if (!fired.ok) throw new Error(fired.error)
    expect(units(after, star!)).toBeGreaterThan(0)
    expect(fired.state.backing.desks.firm!.traders).not.toHaveProperty(star!)
  })
})
