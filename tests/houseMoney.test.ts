import { expect, test } from 'vitest'
import { HOUSE_LEAST_MONEY } from '../src/data/config'
import { type ActionResult, addAutomationRule, toggleAutomationRule } from '../src/engine/actions'
import { getHouseLimit, getHouseRoom } from '../src/engine/houseMoney'
import type { GameState } from '../src/types/game'
import { createPerson, runDays, withStaff } from './helpers'

const CASH = HOUSE_LEAST_MONEY * 50

function unwrap(result: ActionResult): GameState {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

/** Buys the index fund whenever it is at or below its high, so always. */
function buyAlways(state: GameState): GameState {
  const added = unwrap(addAutomationRule(state, 'buy-the-dip'))
  const rules = added.automation.rules.map((rule) => ({ ...rule, threshold: 0, size: 100, cooldownTicks: 0 }))
  const eager = { ...added, automation: { ...added.automation, rules } }
  const [rule] = rules
  return !rule || rule.enabled ? eager : unwrap(toggleAutomationRule(eager, rule.id))
}

test('rules hold no more than the traders of the firm handle', () => {
  const rich = withStaff(1)
  const { firm } = rich.accounts
  const accounts = { ...rich.accounts, firm: { ...firm, cash: CASH, reinvestsDividends: true } }
  const state = runDays(buyAlways({ ...rich, accounts }), 60)
  const invested = (state.accounts.firm.holdings.adx?.shares ?? 0) * (state.assets.adx?.price ?? 0)
  expect(invested).toBeGreaterThan(HOUSE_LEAST_MONEY * 0.8)
  expect(invested).toBeLessThan(HOUSE_LEAST_MONEY * 1.2)
})

test('people make room for more', () => {
  const state = withStaff(1, { ...createPerson('trader', 'tess', 80), level: 60 })
  expect(getHouseLimit(state, 'firm')).toBeGreaterThan(HOUSE_LEAST_MONEY * 5)
  expect(getHouseRoom(state, state.accounts.firm)).toBe(getHouseLimit(state, 'firm'))
})
