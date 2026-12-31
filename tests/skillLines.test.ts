import { expect, test } from 'vitest'
import { KEY_POSTS } from '../src/data/keyPeople'
import { MANAGEMENT_POSTS } from '../src/data/management'
import { ROLES } from '../src/data/roles'
import { LINE_LEVELS, SKILL_LINES } from '../src/data/skillLines'
import { learnSkill } from '../src/engine/actions'
import { getMomentFactor, getTeaching } from '../src/engine/experience'
import { MANAGER_SLOT } from '../src/engine/keyPeople'
import { CEO_ROLE } from '../src/engine/management'
import { LEADER_ROLE } from '../src/engine/regions'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { canFindLine, findLine, findOutLine } from '../src/engine/skillLines'
import { getOwnBranches, getSkillTree } from '../src/engine/skillTree'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffMember } from '../src/types/game'
import { createTestPerson, withStaff } from '../balance/setups'
import { runDays } from './helpers'

const create = (id: string, changes: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('trader', 40),
  id,
  ...changes,
})
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))

test('every job has lines, and every line has a job and a branch id of its own', () => {
  const jobs = [
    ...Object.keys(ROLES), MANAGER_SLOT, LEADER_ROLE, CEO_ROLE,
    ...[...KEY_POSTS, ...MANAGEMENT_POSTS].map(({ id }) => id),
  ]
  for (const job of jobs) expect(SKILL_LINES.filter(({ roles }) => roles.includes(job)).length, job).toBeGreaterThan(1)
  const taken = new Set(jobs.flatMap((job) => getSkillTree(job).branches.map(({ id }) => id)))
  for (const { id, roles } of SKILL_LINES) {
    expect(taken.has(id)).toBe(false)
    expect(roles.every((role) => jobs.includes(role)), id).toBe(true)
  }
})

test('a line shows after some time at work, and is another one for other people', () => {
  const people = Array.from({ length: 400 }, (_, i) => create(`person-${i}`))
  const at = (level: number) => people.map((person) => findOutLine({ ...person, level }))
  expect(at(LINE_LEVELS.min - 1).every(({ line }) => line === null)).toBe(true)
  const early = at(LINE_LEVELS.min + 1).filter(({ line }) => line).length
  expect(early).toBeGreaterThan(0)
  expect(early).toBeLessThan(people.length)
  const found = at(LINE_LEVELS.max).map((person) => findLine(person))
  expect(found.every(Boolean)).toBe(true)
  const count = (rarity: string) => found.filter((line) => line?.rarity === rarity).length
  expect(count('common')).toBeGreaterThan(count('rare') * 2)
  expect(count('rare')).toBeGreaterThan(count('legendary'))
})

test('a found line is news, a branch to learn, and stays after a reload', () => {
  const state = runDays(withStaff(createInitialState(1), create('a', { level: LINE_LEVELS.max, skillPlan: ['trader-discipline'] })), 1)
  const [member] = state.staff
  const line = member && findLine(member)
  if (!member || !line) throw new Error('No line')
  // Books that have turned up join the plan too.
  const planned = member.skillPlan.filter((id) => !id.startsWith('book-'))
  expect(canFindLine(member)).toBe(false)
  expect(planned).toEqual(['trader-discipline', line.id])
  expect(state.journal.filter(({ kind }) => kind === 'lineFound')).toHaveLength(1)
  expect(getOwnBranches(member)).toContain(line)
  const fresh = { ...state, staff: [{ ...member, level: 20, perks: [], skillPlan: [] }] }
  const taught = learnSkill(fresh, 'a', line.id)
  expect(taught.ok && taught.state.staff[0]?.perks).toEqual([line.steps[0]?.id])
})

test('the player never sees a line before it shows, and a line that is gone is found anew', () => {
  const hired = createInitialState(1)
  const trader = { ...create('trader-mina-park'), archetypeId: 'pit-veteran' }
  expect(JSON.stringify(getStaffTabView(withStaff(hired, trader)))).not.toContain('line-')
  const known = migrateSave(JSON.parse(JSON.stringify(hired)))
  expect(known).not.toBeNull()
  const candidate = getStaffTabView(hired).candidates[0]
  if (!candidate) throw new Error('Nobody to hire')
  const saved = withStaff(hired, create(candidate.id, { level: 9, line: 'gone' }))
  expect(reload(saved)?.staff[0]?.line ?? null).toBeNull()
})

test('lines can strengthen teaching and special moments, but never open them', () => {
  const lucky = { perks: ['line-star-fortune', 'line-teacher-heirs'] }
  const [young, old] = [create('y', { level: 5 }), create('o', { level: 40 })]
  expect(getMomentFactor({ ...young, ...lucky }, 'criticalTrade')).toBe(0)
  expect(getTeaching({ ...young, ...lucky })).toBe(0)
  expect(getMomentFactor({ ...old, ...lucky }, 'criticalTrade')).toBeGreaterThan(getMomentFactor(old, 'criticalTrade'))
  expect(getTeaching({ ...old, ...lucky })).toBeGreaterThan(getTeaching(old))
})
