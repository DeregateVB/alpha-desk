import { afterEach, expect, test } from 'vitest'
import { RULE_JUDGE_DAYS, RULE_TRIES_KEPT, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { addAutomationRule, deleteAutomationRule, toggleAutomationRule, updateAutomationRule, type ActionResult } from '../src/engine/actions'
import { getModifiers } from '../src/engine/modifiers'
import { compareTries, isSureResult, judgeOrders, watchOrder } from '../src/engine/ruleResults'
import { migrateSave } from '../src/engine/save'
import { getAutomationTabView } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'
import { delist } from '../src/engine/stockMarket'
import { setSwitchedOff } from '../src/engine/switches'
import type { AutomationLogEntry, AutomationRule, GameState } from '../src/types/game'

const STOCK = 'nova'

afterEach(() => setSwitchedOff())

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const getRule = (state: GameState): AutomationRule => {
  const rule = state.automation.rules[0]
  if (!rule) throw new Error('No rule')
  return rule
}

const create = (templateId = 'stop-loss') => unwrap(addAutomationRule(createInitialState(1), templateId))

/** The rule traded ten shares at the price of now, without costs. */
function trade(state: GameState): GameState {
  const rule = getRule(state)
  const entry: AutomationLogEntry = {
    tick: state.tick,
    ruleId: rule.id,
    triggerType: rule.triggerType,
    actionType: rule.actionType,
    assetId: STOCK,
    shares: 10,
    total: 10 * (state.assets[STOCK]?.price ?? 0),
    costs: 0,
    early: false,
  }
  const { automation } = state
  return watchOrder({ ...state, automation: { ...automation, log: [entry, ...automation.log] } }, rule, entry)
}

function movePrice(state: GameState, assetId: string, factor: number): GameState {
  const asset = state.assets[assetId]
  if (!asset) throw new Error(`No ${assetId}`)
  return { ...state, assets: { ...state.assets, [assetId]: { ...asset, price: asset.price * factor } } }
}

const later = (state: GameState, days = RULE_JUDGE_DAYS): GameState => {
  const next = { ...state, tick: state.tick + days * TICKS_PER_DAY }
  return judgeOrders(next, TICK_DT, getModifiers(next))
}

const resultOf = (state: GameState) => state.automation.results.tries[0]?.effect ?? NaN

test('a sale before a fall helped, and one before a rise did not', () => {
  const sold = trade(create())
  const early = later(movePrice(sold, STOCK, 0.5), RULE_JUDGE_DAYS - 1)
  expect(early.automation.results.open).toHaveLength(1)

  const fallen = later(movePrice(sold, STOCK, 0.5))
  expect(fallen.automation.results.open).toEqual([])
  expect(resultOf(fallen)).toBeGreaterThan(0)
  expect(fallen.automation.log[0]?.result).toBeGreaterThan(0)
  expect(fallen.automation.results.tries[0]).toMatchObject({ orders: 1, good: 1 })
  expect(resultOf(later(movePrice(sold, STOCK, 1.5)))).toBeLessThan(0)
})

test('something bought counts the other way round', () => {
  const bought = trade(create('buy-the-dip'))
  expect(resultOf(later(movePrice(bought, STOCK, 1.5)))).toBeGreaterThan(0)
  expect(resultOf(later(movePrice(bought, STOCK, 0.5)))).toBeLessThan(0)
})

test('each set of settings has its own result, and going back goes on with the old one', () => {
  const first = later(movePrice(trade(create()), STOCK, 0.5))
  const { id, threshold } = getRule(first)
  const changed = unwrap(updateAutomationRule(first, id, { threshold: threshold + 5 }))
  const [before] = getAutomationTabView(changed).rules
  expect(before?.result).toBeNull()
  expect(before?.earlier).toMatchObject([{ orders: 1, canUse: true, changes: [{ value: threshold }] }])

  const second = later(trade(changed))
  expect(second.automation.results.tries).toHaveLength(2)
  const back = later(trade(unwrap(updateAutomationRule(second, id, { threshold }))))
  expect(getAutomationTabView(back).rules[0]?.result?.orders).toBe(2)
  expect(back.automation.results.tries).toHaveLength(2)
})

test('only the latest settings are kept, and a deleted rule leaves nothing', () => {
  let state = create()
  const { id } = getRule(state)
  for (let threshold = 1; threshold <= RULE_TRIES_KEPT + 3; threshold++) {
    state = trade({ ...unwrap(updateAutomationRule(state, id, { threshold })), tick: state.tick + 1 })
  }
  const { tries, open } = state.automation.results
  expect(tries).toHaveLength(RULE_TRIES_KEPT)
  expect(tries.some(({ settings }) => settings.threshold === 1)).toBe(false)
  expect(open).toHaveLength(RULE_TRIES_KEPT)
  expect(unwrap(deleteAutomationRule(state, id)).automation.results).toEqual({ tries: [], open: [] })
})

test('a stock that leaves the market is judged with what its shares paid', () => {
  const sold = trade(create())
  const price = sold.assets[STOCK]?.price ?? 0
  expect(delist(sold, STOCK, 0).automation.log[0]?.result).toBeCloseTo(10 * price)
  expect(delist(sold, STOCK, price * 2).automation.log[0]?.result).toBeCloseTo(-10 * price)
  expect(delist(sold, STOCK, 0).automation.results.open).toEqual([])
})

test('results survive a save, and broken ones are dropped', () => {
  const state = trade(later(trade(create())))
  const load = (value: unknown) => migrateSave(JSON.parse(JSON.stringify(value)))?.automation.results
  expect(load(state)).toEqual(state.automation.results)
  const { results: _gone, ...old } = state.automation
  expect(load({ ...state, automation: old })).toEqual({ tries: [], open: [] })
  const broken = { tries: [{ id: 1, ruleId: 'rule-9' }, 7], open: [{ tryId: 4 }, null] }
  expect(load({ ...state, automation: { ...old, results: broken } })).toEqual({ tries: [], open: [] })
})

test('a few lucky orders prove nothing', () => {
  const tried = { ...trade(create()).automation.results.tries[0]!, orders: 5, effect: 0.5, squares: 0.0501 }
  expect(isSureResult(tried)).toBe(false)
  expect(isSureResult({ ...tried, orders: 50, effect: 5, squares: 0.6 })).toBe(true)
  expect(isSureResult({ ...tried, orders: 50, effect: 0.5, squares: 2 })).toBe(false)
})

test('settings are compared over the same time, and only when the difference is clear', () => {
  const rare = { ...trade(create()).automation.results.tries[0]!, ticks: 1000, orders: 20, effect: -0.2, squares: 0.003 }
  // Each order costs the same, but there are four times as many.
  const often = { ...rare, orders: 80, effect: -0.8, squares: 0.012 }
  expect(compareTries(rare, often)).toBe(1)
  expect(compareTries(often, rare)).toBe(-1)
  expect(compareTries(rare, { ...often, ticks: 4000 })).toBe(0)
  const never = { ...rare, orders: 0, effect: 0, squares: 0 }
  expect(compareTries(never, often)).toBe(1)
  expect(compareTries({ ...never, ticks: 1 }, often)).toBe(0)
  expect(compareTries(never, { ...often, orders: 5, effect: -0.05, squares: 0.0005 })).toBe(0)
})

test('time counts only while the rule is on', () => {
  const off = create()
  expect(later(off, 1).automation.results.tries).toEqual([])
  const on = later(unwrap(toggleAutomationRule(off, getRule(off).id)), 1)
  expect(on.automation.results.tries).toMatchObject([{ orders: 0, ticks: TICKS_PER_DAY }])
  expect(getAutomationTabView(on).rules[0]?.result).toBeNull()
})

test('the screen gets a verdict and no amounts', () => {
  const state = later(movePrice(trade(create()), STOCK, 0.5))
  const view = getAutomationTabView(state)
  expect(view.rules[0]?.result).toEqual({ orders: 1, good: 1, open: 0, verdict: null })
  expect(view.executions[0]?.helped).toBe(true)
  const tries = state.automation.results.tries.map((t) => ({ ...t, orders: 50, effect: 5, squares: 0.6 }))
  const sure = { ...state, automation: { ...state.automation, results: { tries, open: [] } } }
  expect(getAutomationTabView(sure).rules[0]?.result?.verdict).toBe('helps')
})

test('switched off, nothing is counted', () => {
  setSwitchedOff(['feature:ruleResults'])
  expect(trade(create()).automation.results).toEqual({ tries: [], open: [] })
})
