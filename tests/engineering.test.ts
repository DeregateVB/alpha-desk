import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { addAutomationRule, setRuleFixed, toggleAutomationRule, updateAutomationRule } from '../src/engine/actions'
import { getSlip, getTraderBudget } from '../src/engine/desk'
import { getCareTarget, getMachineGain, getMachineModifiers, getNextNumbers, getOutageChance, getRulePart, getTestDays, getTraderPart, MACHINES } from '../src/engine/engineering'
import { runEngineering } from '../src/engine/engineerStage'
import { getEngineerTimeView, getRuleCareView } from '../src/engine/engineerView'
import { planRule } from '../src/engine/automation'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { getEffectsOf, getProgramEffects } from '../src/engine/programs'
import { checkRuleOrder } from '../src/engine/ruleCare'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getReportView } from '../src/engine/staffReportView'
import { setSwitchedOff } from '../src/engine/switches'
import type { EngineeringState, GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const engineer = (setting = 0, change: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('systemsEngineer', 85), id: 'se', name: 'se', mandate: { budgetShare: 0.5, setting }, ...change,
})
const holding = (id: string) => engineer(1, { items: [id], perks: [id] })
/** A firm with a rule that closes every trade 15% below what was paid. */
const firm = (...staff: StaffMember[]): GameState => {
  const added = addAutomationRule(withStaff(createInitialState(1), ...staff), 'stop-loss')
  const on = added.ok && toggleAutomationRule(added.state, 'rule-1')
  if (!on || !on.ok) throw new Error('No rule')
  return on.state
}
const change = (state: GameState, edit: Partial<EngineeringState>): GameState => ({ ...state, engineering: { ...state.engineering, ...edit } })
const setParts = (state: GameState, units: Record<string, number>): GameState => ({
  ...state,
  attention: {
    ...state.attention,
    people: { se: { nextTick: 1e9, together: {}, parts: Object.fromEntries(Object.entries(units).map(([id, n]) => [id, { units: n, sinceTick: 0, reason: 'worth' }])) } },
  },
})
const day = (state: GameState, days = 1): GameState => {
  const next = { ...state, tick: state.tick + days * TICKS_PER_DAY }
  return runEngineering(next, 0, getModifiers(next))
}
const PART = getRulePart('rule-1')
const number = (state: GameState) => state.automation.rules[0]!.threshold

test('machines make every trade cheaper, clumsy ones most of all', () => {
  const state = setParts(firm(engineer()), { [MACHINES]: 3 })
  const [mods, usual] = [getModifiers(state), getModifiers(firm())]
  expect(mods.feeMult).toBeLessThan(usual.feeMult)
  expect(mods.clumsyMult).toBeLessThan(mods.feeMult)
  const trader = createTestPerson('trader', 15)
  expect(getSlip(trader, 1_000, mods)).toBeLessThan(getSlip(trader, 1_000))
  expect(getMachineGain(engineer(1), 2)).toBeGreaterThan(getMachineGain(engineer(-1), 2))
})

test('only bold engineers break their machines, and the red switch keeps the damage away', () => {
  expect(getOutageChance(engineer(-1), 4)).toBe(0)
  expect(getOutageChance(engineer(0), 4)).toBe(0)
  expect(getOutageChance(engineer(1), 4)).toBeGreaterThan(0)
  const broken = (person: StaffMember) => change(setParts(firm(person), { [MACHINES]: 3 }), { outageUntilTick: 1e6 })
  expect(getMachineModifiers(broken(engineer(1)))?.feeMult).toBeGreaterThan(1)
  const stopped = broken(holding('big-red-switch'))
  expect(getMachineModifiers(stopped)).toBeNull()
  const plan = planRule(stopped, stopped.automation.rules[0]!, getModifiers(stopped))
  expect(plan.status).toBe('blocked')
})

test('a program gets to know a rule with time, and slowly forgets it without', () => {
  let state = setParts(firm(engineer()), { [PART]: 3 })
  for (let i = 0; i < 200; i++) state = day(change(state, { nextTestTick: 1e9 }))
  const care = state.engineering.rules['rule-1']!.care
  expect(care).toBeGreaterThan(getCareTarget(state.staff[0]!, 3) * 0.8)
  expect(care).toBeLessThan(getCareTarget(state.staff[0]!, 3))
  state = setParts(state, { [MACHINES]: 3 })
  const later = day(change(state, { nextTestTick: 1e9 })).engineering.rules['rule-1']!.care
  expect(later).toBeLessThan(care)
  expect(later).toBeGreaterThan(care * 0.95)
})

test('an order that looks like a mistake waits, and one that makes sense goes out', () => {
  const state = change(firm(engineer(0, { skills: { systems: 99, judgment: 99 } })), { rules: { 'rule-1': { care: 1, base: 15, number: 15, set: 15 } } })
  const rule = state.automation.rules[0]!
  const def = getMarket(state).stocks[0]!
  const order = { assetId: def.id, shares: 10, position: null }
  const priced = (factor: number): GameState => ({ ...state, assets: { ...state.assets, [def.id]: { ...state.assets[def.id]!, price: state.assets[def.id]!.price * factor } } })
  const cheap = checkRuleOrder(priced(0.5), rule, order, getModifiers(state))
  expect(cheap.isHeld).toBe(true)
  expect(cheap.state.engineering.held).toHaveLength(1)
  expect(cheap.state.staffReports.waiting).toHaveLength(1)
  expect(checkRuleOrder(priced(2), rule, order, getModifiers(state)).isHeld).toBe(false)
  setSwitchedOff(['feature:systemsEngineers'])
  expect(checkRuleOrder(priced(0.5), rule, order, getModifiers(state)).isHeld).toBe(false)
})

test('a try stays near the number of the player, and ends with the better one', () => {
  const start = day(setParts(firm(engineer()), { [PART]: 3 }))
  const [running] = start.engineering.tests
  expect(running).toMatchObject({ ruleId: 'rule-1', from: 15 })
  expect(number(start)).toBe(running!.to)
  expect(number(start)).not.toBe(15)
  expect(getRuleCareView(start, start.automation.rules[0]!)?.test).toMatchObject({ from: 15 })
  const rule = start.automation.rules[0]!
  const settle = (effect: number): GameState => {
    const { target, regimeId, actionType, sizingMode, size, cooldownTicks, triggerType } = rule
    const settings = { triggerType, target, threshold: 15, regimeId, actionType, sizingMode, size, cooldownTicks }
    const tried = { ruleId: 'rule-1', orders: 50, good: 25, ticks: 10_000, squares: 0.0001, lastTick: 0 }
    const results = {
      tries: [{ ...tried, id: 1, settings, effect: 0 }, { ...tried, id: 2, settings: { ...settings, threshold: running!.to }, effect }],
      open: [],
    }
    return day({ ...start, automation: { ...start.automation, results } }, getTestDays(start.staff[0]!) + 1)
  }
  expect(number(settle(1))).toBe(running!.to)
  expect(settle(1).engineering).toMatchObject({ tested: 1, kept: 1 })
  expect(settle(-1).engineering).toMatchObject({ tested: 1, kept: 0 })
  expect(number(settle(-1))).toBe(15)
  const care = { care: 0, base: 15, number: 15, set: 15 }
  for (const threshold of [8, 15, 29]) {
    for (const next of getNextNumbers(engineer(1), { ...rule, threshold }, care)) {
      expect(next).toBeGreaterThanOrEqual(7.5)
      expect(next).toBeLessThanOrEqual(30)
    }
  }
})

test('the player has the last word about every number', () => {
  const start = day(setParts(firm(engineer()), { [PART]: 3 }))
  const typed = updateAutomationRule(start, 'rule-1', { threshold: 40 })
  const own = typed.ok ? day(change(typed.state, { nextTestTick: 1e9 })) : start
  expect(number(own)).toBe(40)
  expect(own.engineering.tests).toEqual([])
  expect(own.engineering.rules['rule-1']).toMatchObject({ base: 40, number: 40 })
  const fixed = setRuleFixed(start, 'rule-1', true)
  const kept = fixed.ok ? day(day(fixed.state, 100), 100) : start
  expect(number(kept)).toBe(15)
  expect(kept.engineering.tests).toEqual([])
  const free = setRuleFixed(kept, 'rule-1', false)
  expect(free.ok && free.state.automation.rules[0]).not.toHaveProperty('isFixed')
})

test('without the engineer a running try ends, and rules get back their number', () => {
  const start = day(setParts(firm(engineer()), { [PART]: 3 }))
  const alone = day({ ...start, staff: [] })
  expect(number(alone)).toBe(15)
  expect(alone.engineering.tests).toEqual([])
})

test('a second screen runs two tries, and a blueprint follows the mood of the market', () => {
  const two = (person: StaffMember) => {
    const added = addAutomationRule(firm(person), 'take-profit')
    const on = added.ok && toggleAutomationRule(added.state, 'rule-2')
    if (!on || !on.ok) throw new Error('No rule')
    let state = setParts(on.state, { [PART]: 2, [getRulePart('rule-2')]: 2 })
    for (let i = 0; i < 100; i++) state = day(state)
    return state.engineering.tests.length
  }
  expect(two(engineer(0))).toBe(1)
  expect(two(holding('second-screen'))).toBe(2)
  const state = change(setParts(firm(holding('blueprint')), { [PART]: 2 }), { nextTestTick: 1e9 })
  const inMood = (regimeId: string) => number(day({ ...state, macro: { ...state.macro, regimeId } }))
  expect(inMood('downturn')).toBeGreaterThan(inMood('expansion'))
})

const T1 = { ...createTestPerson('trader', 60), id: 't1', name: 't1' }
const settled = (person: StaffMember, days = 6_000): GameState => {
  let state = setParts(firm(T1, person), { [getTraderPart('t1')]: 2 })
  for (let i = 0; i < days; i++) state = day(state)
  return state
}

test('a program lets a trader handle more and be faster, and careful and bold ones differ', () => {
  const state = settled(engineer())
  const { book, look } = getProgramEffects(state, T1)
  expect(book).toBeGreaterThan(1.2)
  expect(look).toBeLessThan(0.9)
  expect(getTraderBudget(state, T1).handles / getTraderBudget(firm(T1), T1).handles).toBeCloseTo(book)
  const [careful, bold] = [getEffectsOf(engineer(-1), 0.6), getEffectsOf(engineer(1), 0.6)]
  expect(careful.book).toBeGreaterThan(bold.book)
  expect(careful.look).toBeGreaterThan(bold.look)
  expect(getProgramEffects(change(state, { outageUntilTick: 1e9 }), T1)).toEqual({ book: 1, look: 1 })
  expect(getProgramEffects({ ...state, staff: [T1] }, T1)).toEqual({ book: 1, look: 1 })
  setSwitchedOff(['feature:systemsEngineers'])
  expect(getProgramEffects(state, T1)).toEqual({ book: 1, look: 1 })
})

test('a program saves time with a client too, and changes neither how much they handle nor whose money it is', () => {
  const state = settled(engineer())
  const away = { ...T1, accountId: 'client-1' }
  expect(getProgramEffects(state, away)).toEqual({ book: 1, look: getProgramEffects(state, T1).look })
  // It does not get worse while they are away.
  const known = (next: GameState) => next.engineering.programs.t1 ?? 0
  const onLoan = { ...state, staff: state.staff.map((member) => (member.id === 't1' ? away : member)) }
  expect(known(day(onLoan))).toBeGreaterThanOrEqual(known(state) * 0.999)
  expect(day(onLoan).accounts).toEqual(onLoan.accounts)
  expect(getProgramEffects(state, { ...T1, accountId: 'team-1' })).toEqual({ book: 1, look: 1 })
  setSwitchedOff(['feature:clientSupport'])
  expect(getProgramEffects(state, away)).toEqual({ book: 1, look: 1 })
})

test('programs forget when the mood of the market changes, but not with a blueprint', () => {
  const inNewMood = (person: StaffMember) => {
    const state = settled(person)
    const moved = day({ ...state, macro: { ...state.macro, regimeId: 'downturn' } })
    return (moved.engineering.programs.t1 ?? 0) / (state.engineering.programs.t1 ?? 1)
  }
  expect(inNewMood(engineer())).toBeLessThan(0.45)
  expect(inNewMood(holding('blueprint'))).toBeGreaterThan(0.99)
})

test('a firm with an engineer runs, can be saved, and shows what they do', () => {
  const traders = [40, 60].map((skill, i) => ({ ...createTestPerson('trader', skill), id: `t${i}`, name: `t${i}` }))
  const state = runDays(firm(...traders, engineer(1)), 400)
  expect(findBrokenNumbers(state)).toEqual([])
  const view = getEngineerTimeView(state, state.staff.at(-1)!)
  expect(view?.traders.length).toBeGreaterThan(0)
  // Traders bring far more than rules, also once they have trades that a rule could close.
  const parts = state.attention.people.se?.parts ?? {}
  expect(Object.keys(parts).some((id) => id.startsWith('trader-'))).toBe(true)
  const report = getReportView(state, state.staff.at(-1)!)
  expect(report?.total?.brought).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.engineering).toEqual(state.engineering)
  expect(loaded?.attention).toEqual(state.attention)
})
