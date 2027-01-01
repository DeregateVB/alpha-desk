import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, withStaff } from '../balance/setups'
import { INTERNS } from '../src/data/traders'
import { PROMOTION_RAISE, PROMOTIONS } from '../src/data/promotions'
import { promoteStaff } from '../src/engine/actions'
import { FIRM_ID } from '../src/engine/accounts'
import { getIntel } from '../src/engine/catalystIntel'
import { getMarket } from '../src/engine/listings'
import { getSkillCeiling, MOST_WORK_SKILL } from '../src/engine/mastery'
import { getInsightReader } from '../src/engine/desk/trader'
import { migrateSave } from '../src/engine/save'
import { getScoutSkill } from '../src/engine/scouting'
import { getFirstHireView, getStaffTabView } from '../src/engine/selectors'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember } from '../src/types/game'

afterEach(() => setSwitchedOff())

const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))!
const intern: StaffMember = { ...createTestPerson('trader', 30), archetypeId: 'intern' }
const withSkills = (member: StaffMember, value: number): StaffMember => ({
  ...member,
  skills: Object.fromEntries(Object.keys(member.skills).map((key) => [key, value])),
})

test('every first person of a new firm is a plain intern, and the card stays quiet', () => {
  expect(INTERNS.every(({ archetypeId }) => archetypeId === 'intern')).toBe(true)
  const view = getFirstHireView(createGame(3, 200_000))!
  expect(view.types.map(({ id }) => id)).toEqual(['intern'])
  expect(view.types[0]!.people).toHaveLength(4)
  const card = getStaffTabView(withStaff(createGame(3, 200_000), { ...intern, level: 1 })).members[0]!
  expect(card.band.rank).toBe(0)
  expect(card.promotions!.every(({ missing }: { missing: string[] }) => missing.length > 0)).toBe(true)
})

test('an intern who meets a gate is promoted and keeps everything', () => {
  const gate = PROMOTIONS.find(({ to }) => to === 'day-trader')!
  const ready: StaffMember = { ...withSkills(intern, 35), level: gate.level, xp: 12, perks: ['x'], feats: { closedTrades: 3 } }
  const state = withStaff(createGame(3, 200_000), ready)
  expect(promoteStaff(state, ready.id, 'quant-trader').ok).toBe(false)
  const result = promoteStaff(state, ready.id, 'day-trader')
  if (!result.ok) throw new Error(result.error)
  const after = result.state.staff[0]!
  expect(after).toEqual({ ...ready, archetypeId: 'day-trader', salaryPerMinute: Math.round(ready.salaryPerMinute * PROMOTION_RAISE) })
  expect(reload(result.state).staff[0]!.archetypeId).toBe('day-trader')
  expect(promoteStaff(result.state, ready.id, 'macro-trader').ok).toBe(false)
  setSwitchedOff(['feature:promotions'])
  expect(promoteStaff(state, ready.id, 'day-trader').ok).toBe(false)
})

test('a promoted person of the fixed list and a retired day intern load right', () => {
  const listed = createGame(3, 200_000)
  const fixed = INTERNS[0]!
  const member = { ...intern, id: fixed.id, name: fixed.name }
  const promoted = reload(withStaff(listed, { ...member, archetypeId: 'macro-trader' }))
  expect(promoted.staff[0]!.archetypeId).toBe('macro-trader')
  const old = reload(withStaff(listed, { ...member, id: `${fixed.id}~a-1`, archetypeId: 'day-trading-intern' }))
  expect(old.staff[0]!.archetypeId).toBe('day-trader')
})

test('a master is felt past 99 and nobody else changes', () => {
  expect(getSkillCeiling(withSkills(intern, 99))).toBe(99)
  const master = withSkills(createTestPerson('trader', 99), 300)
  expect(getSkillCeiling(master)).toBeGreaterThan(99)
  expect(getSkillCeiling(master)).toBeLessThanOrEqual(MOST_WORK_SKILL)

  const analyst = withSkills(createTestPerson('analyst', 99), 250)
  expect(getScoutSkill(analyst)).toBeGreaterThan(99)
  const game = withStaff(createGame(3, 200_000), master, analyst)
  const def = getMarket(game).stocks[0]!
  expect(getIntel(game, FIRM_ID)(def)).toBeGreaterThan(getIntel(withStaff(createGame(3, 200_000), master, withSkills(analyst, 99)), FIRM_ID)(def))
  expect(getInsightReader(game, master)(def).skill).toBeGreaterThan(99)
  expect(getStaffTabView(game).members[0]!.band.rank).toBeGreaterThan(0)

  const loaded = reload(game)
  expect(loaded.staff[0]!.skills).toEqual(master.skills)
  setSwitchedOff(['feature:mastery'])
  expect(getSkillCeiling(master)).toBe(99)
})
