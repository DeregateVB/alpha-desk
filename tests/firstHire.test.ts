import { expect, test } from 'vitest'
import { DESK_LOG_LENGTH } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { INTERNS } from '../src/data/traders'
import { setAccount } from '../src/engine/accounts'
import { addAutomationRule, buyAsset, hireStaff, type ActionResult } from '../src/engine/actions'
import { getFreeHolding } from '../src/engine/positions'
import { getSourceModifiers } from '../src/engine/modifiers'
import { getFirstHireView } from '../src/engine/selectors'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const isIntern = (id: string) => INTERNS.some((intern) => intern.id === id)
const [intern] = INTERNS
if (!intern) throw new Error('No intern')

/** What an older save looks like: shares that the player once bought, and nobody to look after them. */
const withOldShares = (): GameState => unwrap(buyAsset(createInitialState(3), 'kern', 20))

test('a new firm is offered its interns until somebody works for it', () => {
  const state = createInitialState(1)
  expect(getFirstHireView(state)?.interns.map(({ id }) => id)).toEqual(INTERNS.map(({ id }) => id))
  expect(getFirstHireView(unwrap(hireStaff(state, intern.id)))).toBeNull()
})

test('a firm without any money still finds an intern', () => {
  const fresh = createInitialState(1)
  const broke = setAccount(fresh, { ...fresh.accounts.firm, cash: 0 })
  for (const { id } of INTERNS) expect(hireStaff(broke, id).ok).toBe(true)
})

test('an intern makes the first trades without the player', () => {
  const state = runDays(unwrap(hireStaff(createInitialState(1), intern.id)), 60)
  expect(state.desk.trades.length).toBeGreaterThan(0)
  expect(state.desk.trades.length).toBeLessThanOrEqual(DESK_LOG_LENGTH)
})

test('recruits who come and go are never interns', () => {
  const state = runDays(createInitialState(1), 200)
  expect(state.recruits.pool.length).toBeGreaterThan(0)
  expect(state.recruits.pool.some(({ person }) => person.archetypeId === 'intern' || isIntern(person.id))).toBe(false)
})

test('nobody touches old shares while nobody works, and the first trader sells them later', () => {
  const alone = runDays(withOldShares(), 30)
  expect(getFreeHolding(alone, alone.accounts.firm, 'kern')?.shares).toBeGreaterThanOrEqual(20)
  const state = runDays(unwrap(hireStaff(alone, intern.id)), 600)
  expect(getFreeHolding(state, state.accounts.firm, 'kern')?.shares ?? 0).toBeLessThan(1)
})

test('shares that a rule trades are left to the rule', () => {
  const added = unwrap(addAutomationRule(withOldShares(), 'take-profit'))
  const rules = added.automation.rules.map((rule) => ({
    ...rule,
    enabled: true,
    threshold: 1e6,
    target: { scope: 'ticker' as const, assetId: 'kern' },
  }))
  const watched = { ...added, automation: { ...added.automation, rules } }
  const state = runDays(unwrap(hireStaff(watched, intern.id)), 600)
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
