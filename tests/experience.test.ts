import { expect, test } from 'vitest'
import { CLUE_DEPTH, JUDGMENT_ERROR, NOTICE_CHANCE, SELF_KNOWLEDGE, TEMPTATION } from '../src/data/skillCurves'
import { readCurve } from '../src/engine/curve'
import { EARLY_POINT_LEVELS, MASTER_LEVEL, MAX_CHANCE, MAX_STAFF_LEVEL, TICKS_PER_DAY } from '../src/data/config'
import { FEAT_XP, LEVEL_REWARDS } from '../src/data/experience'
import { ROLES } from '../src/data/roles'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { fireStaff, setStudent, type ActionResult } from '../src/engine/actions'
import {
  getItemSlots,
  getNextPointLevel,
  getPointsAt,
  getRaise,
  getRewards,
  getXpToNextLevel, getLessonShare, getXpHelp } from '../src/engine/experience'
import { awardItems } from '../src/engine/items'
import { getMomentChance, MOMENT_IDS, rollMoment } from '../src/engine/moments'
import { getPersonModifiers } from '../src/engine/person'
import { migrateSave } from '../src/engine/save'
import { getSkillTree } from '../src/engine/skillTree'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { runDays } from './helpers'
import saveV4 from './save-v4.json'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const create = (id: string, role: StaffRole, changes: Partial<StaffMember>): StaffMember => {
  const model = STAFF_CANDIDATES.find((candidate) => candidate.role === role)
  if (!model) throw new Error(`Nobody works as ${role}`)
  return { ...createStaffMember({ ...model, id, name: id, salaryPerMinute: 0 }), ...changes }
}
const withTeam = (...staff: StaffMember[]): GameState => ({ ...createInitialState(1), staff })
const find = (state: GameState, id: string): StaffMember => {
  const member = state.staff.find((m) => m.id === id)
  if (!member) throw new Error(`${id} is gone`)
  return member
}
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))
const roles = Object.keys(ROLES) as StaffRole[]

test('there is always a next goal, for every role', () => {
  for (const role of roles) {
    for (let level = 1; level < MAX_STAFF_LEVEL; level++) {
      expect(getRewards(role).some((reward) => reward.level > level), `${role} ${level}`).toBe(true)
      expect(getXpToNextLevel(level + 1)).toBeGreaterThan(getXpToNextLevel(level))
    }
  }
  for (const { level } of LEVEL_REWARDS) expect(level).toBeLessThanOrEqual(MAX_STAFF_LEVEL)
})

test('points never pay for a whole tree, so every person stays a choice', () => {
  expect(getPointsAt(1)).toBe(0)
  expect(getPointsAt(EARLY_POINT_LEVELS)).toBe(EARLY_POINT_LEVELS - 1)
  expect(getNextPointLevel(EARLY_POINT_LEVELS)).toBe(15)
  expect(getNextPointLevel(MAX_STAFF_LEVEL)).toBeNull()
  for (const role of roles.filter((id) => getSkillTree(id).branches.length > 2)) {
    const cost = getSkillTree(role).branches.flatMap(({ steps }) => steps).reduce((sum, s) => sum + s.cost, 0)
    expect(cost).toBeGreaterThan(getPointsAt(MAX_STAFF_LEVEL))
  }
})

test('wages rise by the same sum with every level', () => {
  let wage = 100
  for (let level = 1; level < MAX_STAFF_LEVEL; level++) wage *= getRaise(level)
  expect(wage).toBeCloseTo(100 * (1 + 0.08 * (MAX_STAFF_LEVEL - 1)))
})

test('a person at the top level still works, and no longer gains XP', () => {
  const state = runDays(withTeam(create('top', 'trader', { level: MAX_STAFF_LEVEL })), 5)
  expect(find(state, 'top')).toMatchObject({ level: MAX_STAFF_LEVEL, xp: 0 })
})

test('after 99 points stay, skills grow softly, and gear helps beginners much more than veterans', () => {
  expect(getPointsAt(MAX_STAFF_LEVEL)).toBe(getPointsAt(MASTER_LEVEL))
  const { skills } = find(runDays(withTeam(create('m', 'trader', { level: MASTER_LEVEL, xp: getXpToNextLevel(MASTER_LEVEL) })), 2), 'm')
  const before = create('m', 'trader', {}).skills
  // One level past 99 brings the mastery gain, see `mastery.test.ts`.
  for (const [id, value] of Object.entries(skills)) expect(value).toBeGreaterThan(before[id as keyof typeof before] ?? 0)
  expect(getXpHelp(5, 6)).toBe(6)
  expect(getXpHelp(MASTER_LEVEL, 6)).toBeLessThan(1.3)
  for (let level = 1; level < MAX_STAFF_LEVEL; level++) expect(getLessonShare(level + 1)).toBeLessThanOrEqual(getLessonShare(level))
})

test('hard days teach more than waiting', () => {
  const state = { ...withTeam(create('a', 'trader', { feats: { closedTrades: 0, bigLosses: 0 } })), tick: TICKS_PER_DAY }
  const member = find(state, 'a')
  const traded = { ...member, record: { ...member.record, closedTrades: 3 } }
  const each = FEAT_XP.find(({ feat }) => feat === 'closedTrades')?.xp ?? 0
  expect(find(awardItems({ ...state, staff: [traded] }), 'a').xp).toBe(3 * each)
  // Whoever comes from an older save is not paid for the past.
  expect(find(awardItems({ ...state, staff: [{ ...traded, feats: {} }] }), 'a').xp).toBe(0)
})

test('a special moment needs the level, and the skill only makes it likelier', () => {
  for (const role of roles) {
    const chance = (level: number, skill: number) => {
      const member = create('x', role, { level, morale: 1 })
      const skills = Object.fromEntries(Object.keys(member.skills).map((key) => [key, skill]))
      return Math.max(...MOMENT_IDS.map((id) => getMomentChance({ ...member, skills }, id)))
    }
    expect(chance(9, 99)).toBe(0)
    expect(chance(10, 1)).toBeGreaterThan(0)
    expect(chance(10, 80)).toBeGreaterThan(chance(10, 20))
    expect(chance(60, 80)).toBeGreaterThan(chance(10, 80))
    expect(chance(99, 99)).toBeLessThanOrEqual(MAX_CHANCE)
  }
})

test('moments are counted and never change the luck of the market', () => {
  let state = withTeam(create('a', 'trader', { level: 60 }))
  const { rngState } = state
  let count = 0
  for (let i = 0; i < 500; i++) {
    const roll = rollMoment(state, 'a', 'criticalTrade')
    state = roll.state
    if (roll.happens) count++
  }
  expect(count).toBeGreaterThan(0)
  expect(find(state, 'a').feats.moments).toBe(count)
  expect(state.rngState).toBe(rngState)
})

test('a critical trade is paid out, and is part of the profit', { tags: 'slow' }, () => {
  const start = withTeam(create('a', 'trader', { level: 60 }))
  let state = { ...start, accounts: { firm: { ...start.accounts.firm, cash: 500_000 } } }
  let critical
  for (let i = 0; i < 1_500 && !critical; i++) {
    state = runDays(state, 1)
    critical = state.desk.trades.find((trade) => trade.critical)
  }
  if (!critical) throw new Error('No critical trade in 1,500 days')
  expect(critical.critical).toBeGreaterThan(0)
  // Fees may eat up what a small winner made without it.
  expect(critical.profit).toBeGreaterThan((critical.critical ?? 0) * 0.9)
  expect(find(state, 'a').feats.moments).toBeGreaterThan(0)
  expect(reload(state)?.desk.trades.find((trade) => trade.critical)).toEqual(critical)
})

test('a teacher makes a colleague learn faster, until the colleague has caught up', () => {
  const team = withTeam(
    create('old', 'trader', { level: 15 }),
    create('young', 'trader', {}),
    create('other', 'analyst', {}),
  )
  expect(setStudent(team, 'young', 'old').ok).toBe(false)
  expect(setStudent(team, 'old', 'other').ok).toBe(false)
  const teaching = unwrap(setStudent(team, 'old', 'young'))
  expect(getPersonModifiers(find(teaching, 'old')).outputMult).toBeLessThan(1)
  const alone = find(runDays(team, 20), 'young').xp
  expect(find(runDays(teaching, 20), 'young').xp).toBeGreaterThan(alone * 1.3)

  const grown = { ...teaching, staff: teaching.staff.map((m) => (m.id === 'young' ? { ...m, level: 15 } : m)) }
  expect(find(runDays(grown, 1), 'old').studentId).toBeNull()
  expect(find(unwrap(fireStaff(teaching, 'young')), 'old').studentId).toBeNull()
})

test('saves keep lessons and drop those that are not possible', () => {
  const people = STAFF_CANDIDATES.filter(({ role }) => role === 'trader').slice(0, 2)
  const [a, b] = people.map((person) => createStaffMember(person))
  if (!a || !b) throw new Error('Two traders are needed')
  const save = (level: number, studentId: string) =>
    reload({ ...createInitialState(1), staff: [{ ...a, level, studentId }, b] })
  expect(save(20, b.id)?.staff[0]?.studentId).toBe(b.id)
  expect(save(5, b.id)?.staff[0]?.studentId).toBeNull()
  expect(save(20, 'gone')?.staff[0]?.studentId).toBeNull()
  const old = migrateSave(saveV4)
  expect(old?.moments.rngState).toBeGreaterThanOrEqual(0)
  for (const member of old?.staff ?? []) expect(getItemSlots(member.role, member.level)).toBeGreaterThan(0)
})

test('nobody is ever perfect, whatever their skill and level', () => {
  const [error, depth, self, notice, hype] = [JUDGMENT_ERROR, CLUE_DEPTH, SELF_KNOWLEDGE, NOTICE_CHANCE, TEMPTATION].map((curve) => readCurve(curve, 99))
  expect(error).toBeGreaterThan(0.02)
  for (const share of [depth, self, notice]) expect(share).toBeLessThan(0.98)
  expect(hype).toBeGreaterThan(0.01)
})
