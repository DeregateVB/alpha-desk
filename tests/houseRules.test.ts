import { expect, test } from 'vitest'
import { AUTOMATION_CHECK_INTERVAL_TICKS, TICK_DT } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { addAutomationRule, buyAsset, fireStaff, toggleAutomationRule, updateAutomationRule, type ActionResult } from '../src/engine/actions'
import { planRule, runAutomation } from '../src/engine/automation'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { isStopped } from '../src/engine/riskOffice'
import { migrateSave } from '../src/engine/save'
import { getAutomationTabView } from '../src/engine/selectors'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, RuleSettings } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

/** A firm where two traders hold something, and everything they hold lost a lot. */
function createFallenFirm(): GameState {
  const candidate = STAFF_CANDIDATES.find(({ role }) => role === 'trader')
  if (!candidate) throw new Error('No trader')
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, 60]))
  const staff = ['tess', 'theo'].map((id) =>
    createStaffMember({ ...candidate, id, name: id, skills, salaryPerMinute: 0 }, 'firm'),
  )
  const state = runDays({ ...createInitialState(3), staff }, 40)
  const { firm } = state.accounts
  const holdings = Object.fromEntries(
    Object.entries(firm.holdings).map(([id, holding]) => [id, { ...holding, costBasis: holding.costBasis * 2 }]),
  )
  const positions = state.desk.positions.map((p) => ({ ...p, costBasis: p.costBasis * 2 }))
  expect(new Set(positions.map(({ traderId }) => traderId))).toEqual(new Set(['tess', 'theo']))
  return { ...state, accounts: { ...state.accounts, firm: { ...firm, holdings } }, desk: { ...state.desk, positions } }
}

const addRule = (state: GameState, templateId: string, changes: Partial<Omit<RuleSettings, 'triggerType'>> = {}): GameState => {
  const added = unwrap(addAutomationRule(state, templateId))
  const rule = added.automation.rules.at(-1)
  if (!rule) throw new Error('No rule')
  const changed = unwrap(updateAutomationRule(added, rule.id, changes))
  return rule.enabled ? changed : unwrap(toggleAutomationRule(changed, rule.id))
}

const check = (state: GameState): GameState => {
  let next = state
  for (let i = 0; i < AUTOMATION_CHECK_INTERVAL_TICKS; i++) next = runAutomation(next, TICK_DT, getModifiers(next))
  return next
}

test('a stop loss for everything closes the trades of everyone, and nobody buys them back', () => {
  const start = createFallenFirm()
  const state = check(addRule(start, 'stop-loss'))
  expect(state.desk.positions).toEqual([])
  expect(state.automation.log).toHaveLength(start.desk.positions.length)
  expect(state.automation.rules[0]?.runs).toBe(1)
  expect(state.accounts.firm.cash).toBeGreaterThan(start.accounts.firm.cash)
  for (const { assetId } of start.desk.positions) expect(isStopped(state, 'firm', assetId)).toBe(true)

  const sold = new Set(start.desk.positions.map(({ assetId }) => assetId))
  expect(runDays(state, 5).desk.positions.some(({ assetId }) => sold.has(assetId))).toBe(false)
  // The player sees whose trade it was, and who closed it.
  const { executions } = getAutomationTabView(state)
  expect(new Set(executions.map(({ traderName }) => traderName))).toEqual(new Set(['tess', 'theo']))
  expect(new Set(executions.map(({ key }) => key)).size).toBe(executions.length)
})

test('a rule for one trader leaves everybody else alone', () => {
  const start = createFallenFirm()
  const state = check(addRule(start, 'stop-loss', { target: { scope: 'trader', traderId: 'tess' } }))
  expect(state.desk.positions).toEqual(start.desk.positions.filter(({ traderId }) => traderId === 'theo'))
})

test('a rule for an industry closes only trades in it', () => {
  const start = createFallenFirm()
  const sectorOf = (assetId: string) => getMarket(start).byId.get(assetId)?.sector
  const sector = sectorOf(start.desk.positions[0]?.assetId ?? '')
  if (!sector) throw new Error('Nothing held')
  const state = check(addRule(start, 'stop-loss', { target: { scope: 'sector', sector } }))
  const others = start.desk.positions.filter(({ assetId }) => sectorOf(assetId) !== sector)
  expect(others.length).toBeGreaterThan(0)
  expect(state.desk.positions).toEqual(others)
})

test('a part of a trade goes, and the books still agree', () => {
  const start = createFallenFirm()
  const state = check(addRule(start, 'stop-loss', { size: 50 }))
  for (const before of start.desk.positions) {
    const after = state.desk.positions.find((p) => p.traderId === before.traderId && p.assetId === before.assetId)
    // What would be too small to sell later goes too.
    if (!after) continue
    expect(after.shares).toBeCloseTo(before.shares / 2)
    expect(after.costBasis).toBeCloseTo(before.costBasis / 2)
  }
  expect(state.desk.positions.length).toBeGreaterThan(0)
  for (const [assetId, { shares }] of Object.entries(state.accounts.firm.holdings)) {
    const looked = state.desk.positions.reduce((sum, p) => sum + (p.assetId === assetId ? p.shares : 0), 0)
    expect(shares).toBeCloseTo(looked)
  }
})

test('nobody can be told what to buy, and a trader who left does no harm', () => {
  const start = createFallenFirm()
  const target = { scope: 'trader', traderId: 'tess' } as const
  const [dip] = unwrap(addAutomationRule(start, 'buy-the-dip')).automation.rules
  if (!dip) throw new Error('No rule')
  const bought = unwrap(addAutomationRule(start, 'buy-the-dip'))
  expect(updateAutomationRule(bought, dip.id, { target }).ok).toBe(false)
  expect(getAutomationTabView(start).targetOptions.buy.some(({ options }) => options.some(({ key }) => key === 'trader:tess'))).toBe(false)

  const alone = unwrap(fireStaff(addRule(start, 'stop-loss', { target }), 'tess'))
  const loaded = migrateSave(JSON.parse(JSON.stringify(alone)))
  if (!loaded) throw new Error('Save lost')
  const [rule] = loaded.automation.rules
  expect(rule?.target).toEqual(target)
  expect(rule && planRule(loaded, rule, getModifiers(loaded)).status).toBe('watching')
  expect(check(loaded).automation.log).toEqual([])
})

test('the log keeps the name of the trader in a save', () => {
  const state = check(addRule(createFallenFirm(), 'stop-loss'))
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.automation).toEqual(state.automation)
  expect(loaded?.risk).toEqual(state.risk)
})

test('a rule for everything also sells what nobody looks after', () => {
  const start = createFallenFirm()
  const free = unwrap(buyAsset({ ...start, staff: [], desk: { looks: {}, runs: {}, positions: [], sold: {}, turnedDown: {}, quiet: {}, trades: [] } }, 'adx', 1))
  const state = check(addRule(free, 'stop-loss', { threshold: 1 }))
  expect(state.automation.log.every(({ traderName }) => traderName === undefined)).toBe(true)
  expect(state.automation.log.length).toBeGreaterThan(0)
})
