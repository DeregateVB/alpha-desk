import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson } from '../balance/setups'
import { PROMOTIONS } from '../src/data/promotions'
import { JUDGMENT_ERROR, NOTICE_CHANCE, POSITION_SHARE, RISK_LIMIT, TEMPTATION } from '../src/data/skillCurves'
import { INTERNS } from '../src/data/traders'
import { readCurve } from '../src/engine/curve'
import { getPositionShare } from '../src/engine/desk/trader'
import { MOST_WORK_SKILL } from '../src/engine/mastery'
import { getMissing } from '../src/engine/promotions'
import { getAssetLimit, getOfficerSkill } from '../src/engine/riskOffice'
import { grantLevels } from '../src/engine/staff'
import { createStaffMember, getWorkSkill } from '../src/engine/staffMember'
import { setSwitchedOff } from '../src/engine/switches'
import type { StaffMember, StaffRole } from '../src/types/game'

afterEach(() => setSwitchedOff())

const ROLES: StaffRole[] = ['hrManager', 'officeManager', 'riskOfficer', 'trader']
const withSkills = (member: StaffMember, value: number): StaffMember => ({
  ...member,
  morale: 1,
  skills: Object.fromEntries(Object.keys(member.skills).map((key) => [key, value])),
})

test('nobody gets past 99 in a choice by spirits or perks alone', () => {
  for (const role of ROLES) {
    const member = withSkills(createTestPerson(role, 99), 99)
    // Even with a crisis factor far above anything a perk gives.
    expect(getWorkSkill(member, 3)).toBe(99)
  }
})

test('a master judges better, falls for less and holds risk tighter, softly', () => {
  const state = createGame(3, 200_000)
  for (const role of ROLES) {
    const master = withSkills(createTestPerson(role, 99), 300)
    const skill = getWorkSkill(master)
    expect(skill).toBeGreaterThan(99)
    expect(skill).toBeLessThanOrEqual(MOST_WORK_SKILL)
    for (const curve of [JUDGMENT_ERROR, TEMPTATION]) expect(readCurve(curve, skill)).toBeLessThan(readCurve(curve, 99))
    expect(readCurve(NOTICE_CHANCE, skill)).toBeGreaterThan(readCurve(NOTICE_CHANCE, 99))
  }
  // Nobody is ever perfect.
  expect(readCurve(JUDGMENT_ERROR, MOST_WORK_SKILL)).toBeGreaterThan(0)
  expect(readCurve(TEMPTATION, MOST_WORK_SKILL)).toBeGreaterThan(0)
  expect(readCurve(NOTICE_CHANCE, MOST_WORK_SKILL)).toBeLessThan(1)

  const usual = withSkills(createTestPerson('riskOfficer', 99), 99)
  const master = withSkills(usual, 300)
  expect(getAssetLimit(master)).toBeLessThan(getAssetLimit(usual))
  expect(getAssetLimit(master)).toBeGreaterThanOrEqual(readCurve(RISK_LIMIT, MOST_WORK_SKILL) / 2)
  expect(getOfficerSkill(state, master)).toBeGreaterThan(99)

  const trader = withSkills(createTestPerson('trader', 99), 99)
  expect(getPositionShare(withSkills(trader, 300), 100)).toBeLessThan(getPositionShare(trader, 100))
  expect(getPositionShare(withSkills(trader, 300), 100)).toBeGreaterThanOrEqual(readCurve(POSITION_SHARE, MOST_WORK_SKILL) / 2)

  setSwitchedOff(['feature:mastery'])
  expect(getWorkSkill(withSkills(usual, 300))).toBeLessThanOrEqual(99)
})

test('no intern is stranded: each earns a promotion in the first hours, for a wage a young firm can pay', () => {
  for (const model of INTERNS) {
    let state = { ...createGame(1, 10_000), staff: [createStaffMember(model, 'firm')] }
    // Level 12 takes about three hours.
    state = grantLevels(state, 11) as typeof state
    const ready = PROMOTIONS.filter((gate) => getMissing(state.staff[0]!, { ...gate, goodTrades: 0 }).length === 0)
    expect(ready.length, model.id).toBeGreaterThan(0)
  }
})
