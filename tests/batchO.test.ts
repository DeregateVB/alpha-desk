import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { COMMODITIES, MOST_COMMODITY_PUSH } from '../src/data/commodities'
import { TICKS_PER_DAY } from '../src/data/config'
import { RULE_PLAYS, STEWARD_PACE } from '../src/data/rulePlays'
import {
  addAutomationRule,
  allowAllPlays,
  deleteAutomationRule,
  handOverRule,
  keepRule,
  setRuleStewardOn,
  toggleAutomationRule,
  updateAutomationRuleThreshold,
  type ActionResult,
} from '../src/engine/actions'
import { planRule } from '../src/engine/automation'
import { commodityForces, getCommodityPushes, getCommodityViews, getInputNotes, updateCommodities } from '../src/engine/commodities'
import { getResults } from '../src/engine/company'
import { getMainCompany } from '../src/engine/factory'
import { canTune } from '../src/engine/engineering'
import { updateGoods } from '../src/engine/goodsMarket'
import { getMarket } from '../src/engine/listings'
import { computeEtfPrice } from '../src/engine/market'
import { getModifiers } from '../src/engine/modifiers'
import { getStewardTier } from '../src/engine/ruleSteward'
import { runRuleSteward } from '../src/engine/ruleStewardStage'
import { migrateSave } from '../src/engine/save'
import { createInitialState, SAVE_VERSION } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { AutomationRule, GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays, withCompany } from './helpers'

afterEach(() => setSwitchedOff())

const done = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

// Raw materials -----------------------------------------------------------------------------

const withShock = (state: GameState, goodId = 'oil', push = 0.35): GameState => ({
  ...state,
  commodities: { ...state.commodities, shocks: [{ goodId, title: 'Trouble in an oil region', push, endsTick: state.tick + 60 * TICKS_PER_DAY }] },
})
/** Only the prices of goods move, for so many days. */
const moveGoods = (state: GameState, days: number): GameState => {
  for (let i = 0; i < days; i++) state = updateGoods({ ...state, tick: state.tick + TICKS_PER_DAY }, 0, getModifiers(state))
  return state
}
const setGood = (state: GameState, id: string, price: number): GameState => ({ ...state, goods: { ...state.goods, [id]: { ...state.goods[id], price } } })

test('a shock makes oil dearer, and then what is made with it', () => {
  const start = createInitialState(1)
  const [usual, shocked] = [moveGoods(start, 40), moveGoods(withShock(start), 40)]
  expect(shocked.goods.oil!.price).toBeGreaterThan(usual.goods.oil!.price * 1.15)
  expect(shocked.goods.transport!.price).toBeGreaterThan(usual.goods.transport!.price)
})

test('the mood of the market pulls on raw materials, up to a limit', () => {
  const state = createInitialState(1)
  const falling = { ...state, macro: { ...state.macro, regimeId: 'downturn' } }
  expect(getCommodityPushes(state).oil!).toBeGreaterThan(getCommodityPushes(falling).oil!)
  expect(getCommodityPushes(withShock(state, 'oil', 5)).oil).toBe(MOST_COMMODITY_PUSH)
  setSwitchedOff(['feature:commodities'])
  expect(getCommodityPushes(state)).toEqual({})
})

test('shocks come now and then, end, and leave the luck of the market alone', () => {
  let state = createInitialState(3)
  let seen = 0
  for (let i = 1; i <= 30_000; i++) {
    state = updateCommodities({ ...state, tick: i * TICKS_PER_DAY }, 0, getModifiers(state))
    seen += state.commodities.shocks.length
    for (const { goodId } of COMMODITIES) expect(state.commodities.shocks.filter((s) => s.goodId === goodId).length).toBeLessThan(2)
  }
  expect(seen).toBeGreaterThan(2_000)
  expect(seen).toBeLessThan(40_000)
  expect(state.rngState).toBe(createInitialState(3).rngState)
})

test('each raw material has a fund that follows its price', () => {
  const state = setGood(createInitialState(1), 'oil', 1.5)
  const { byId } = getMarket(state)
  for (const { fundId } of COMMODITIES) expect(byId.get(fundId)?.kind).toBe('etf')
  const fund = byId.get('fund-oil')
  if (fund?.kind !== 'etf') throw new Error('No fund')
  expect(computeEtfPrice(fund, state.assets, byId, state.goods)).toBeCloseTo(150)
  expect(runDays(state, 1).assets['fund-oil']!.price).toBeGreaterThan(120)
})

test('dear oil weighs on everybody but those who pump it, and the screen says so', () => {
  const dear = setGood(createInitialState(1), 'oil', 1.3)
  const { stocks } = getMarket(dear)
  const force = commodityForces(dear)
  expect(force(stocks.find(({ sector }) => sector === 'Energy')!)).toEqual([])
  expect(force(stocks.find(({ sector }) => sector === 'Logistics')!)[0]!.driftAnnual).toBeLessThan(0)
  const oil = getCommodityViews(dear).find(({ goodId }) => goodId === 'oil')!
  expect(oil.note).toMatch(/Oil and gas \+30% lifts Energy and trims the margin of/)
})

test('dear raw materials cost the company, never the firm', () => {
  const state = withCompany()
  const { id, company } = getMainCompany(state)!
  const dear = ['ore', 'oil', 'metals', 'power', 'transport', 'chemicals'].reduce((next, good) => setGood(next, good, 1.5), state)
  expect(getResults(dear, company).profitAnnual).toBeLessThan(getResults(state, company).profitAnnual)
  expect(getInputNotes(dear, company).length).toBeGreaterThan(0)
  expect(getInputNotes(setGood(setGood(setGood(state, 'oil', 1), 'ore', 1), 'crops', 1), company)).toEqual([])
  const [usual, spiked] = [runDays(state, 3), runDays(dear, 3)]
  expect(spiked.accounts[id]!.cash).toBeLessThan(usual.accounts[id]!.cash)
  expect(spiked.accounts.firm!.cash).toBe(usual.accounts.firm!.cash)
})

// Staff who run rules -----------------------------------------------------------------------

const engineer = (skill: number, level: number): StaffMember => ({ ...createTestPerson('systemsEngineer', skill), id: 'se', name: 'Sam', level })
const NEWBIE = engineer(15, 1)
const GOOD = engineer(60, 30)
const MASTER = engineer(99, 120)
const firm = (person: StaffMember, seed = 1, regimeId = 'expansion'): GameState => {
  const state = withStaff(createInitialState(seed), person)
  return { ...state, macro: { ...state.macro, regimeId, shiftTick: 1e9 } }
}
/** Only the one who runs the rules works, for so many days. */
const look = (state: GameState, days: number, each: (state: GameState) => void = () => {}): GameState => {
  for (let i = 0; i < days; i++) {
    const next = { ...state, tick: state.tick + TICKS_PER_DAY }
    state = runRuleSteward(next, 0, getModifiers(next))
    each(state)
  }
  return state
}
const staffRules = (state: GameState): AutomationRule[] => state.automation.rules.filter(({ staffId }) => staffId !== undefined)
/** As if all orders of a rule had brought this share of the firm each. */
const withRecord = (state: GameState, rule: AutomationRule, orders: number, effect: number): GameState => ({
  ...state,
  automation: {
    ...state.automation,
    results: { open: [], tries: [{ id: 1, ruleId: rule.id, settings: rule, orders, good: effect > 0 ? orders : 0, ticks: 1_000, effect: orders * effect, squares: orders * effect ** 2, lastTick: 0 }] },
  },
})

test('what somebody can do with rules grows with skill and level', () => {
  expect([NEWBIE, GOOD, MASTER].map(getStewardTier)).toEqual([1, 2, 3])
  const plays = (person: StaffMember) => {
    const all = Array.from({ length: 12 }, (_, seed) => look(firm(person, seed, 'downturn'), 1_500))
    return new Set(all.flatMap((state) => staffRules(state).map(({ play }) => play)))
  }
  expect([...plays(NEWBIE)].every((id) => RULE_PLAYS.find((play) => play.id === id)!.tier === 1)).toBe(true)
  expect(plays(GOOD).has('hedge')).toBe(true)
  expect(plays(GOOD).has('oil-shield')).toBe(false)
  for (const person of [NEWBIE, GOOD, MASTER]) {
    look(firm(person, 2, 'downturn'), 1_500, (state) => {
      expect(new Set(staffRules(state).map(({ play }) => play)).size).toBeLessThanOrEqual(STEWARD_PACE[getStewardTier(person)].most)
    })
  }
})

test('a beginner picks what does not fit much more often than a master', () => {
  // In good times, taking gains early only clips what runs.
  const wrong = (person: StaffMember) =>
    Array.from({ length: 60 }, (_, seed) => look(firm(person, seed), 1)).filter((state) => staffRules(state)[0]?.play === 'take-gains').length
  expect(wrong(NEWBIE)).toBeGreaterThan(wrong(MASTER) + 5)
})

test('a master buys oil only when news makes it dear', () => {
  const plays = (state: GameState) => staffRules(look(state, 400)).map(({ play }) => play)
  expect(plays(firm(MASTER))).not.toContain('oil-shield')
  const shocked = withShock(firm(MASTER))
  const long = { ...shocked, commodities: { ...shocked.commodities, shocks: shocked.commodities.shocks.map((s) => ({ ...s, endsTick: 1e9 })) } }
  const state = look(long, 400)
  const rules = staffRules(state).filter(({ play }) => play === 'oil-shield')
  expect(rules.map(({ actionType }) => actionType)).toEqual(['buy', 'sell'])
  expect(state.automation.steward.log.some(({ text }) => text.includes('trouble in an oil region'))).toBe(true)
  const mods = getModifiers(state)
  expect(planRule(setGood(state, 'oil', 1.05), rules[0]!, mods).status).toBe('watching')
  expect(planRule(setGood(state, 'oil', 1.2), rules[0]!, mods).status).not.toBe('watching')
})

test('a rule that does harm goes, rests for a while, and one that helps stays', () => {
  const added = done(handOverRule(done(addAutomationRule(firm(MASTER), 'stop-loss')), 'rule-1'))
  const on = done(handOverRule(done(toggleAutomationRule(added, 'rule-1')), 'rule-1'))
  const [rule] = staffRules(on)
  const { watch, every } = STEWARD_PACE[3]
  const bad = withRecord(on, rule!, 10, -0.01)
  const early = look(bad, Math.floor(watch / 4))
  expect(early.automation.rules.some(({ id }) => id === 'rule-1')).toBe(true)
  const late = look(bad, watch + 2 * every)
  expect(late.automation.rules.some(({ id }) => id === 'rule-1')).toBe(false)
  expect(late.automation.steward.cooling['cut-losses']).toBeGreaterThan(late.tick)
  expect(late.automation.steward.log.some(({ text }) => text.startsWith('Sam dropped Stop loss'))).toBe(true)
  const helped = look(withRecord(on, rule!, 10, 0.01), watch + 2 * every)
  expect(helped.automation.rules.some(({ id }) => id === 'rule-1')).toBe(true)
})

test('nobody flips rules back and forth: one change at a look, and looks are far apart', () => {
  for (const person of [NEWBIE, GOOD, MASTER]) {
    let [changes, last, lastTick] = [0, 0, -Infinity]
    const { every } = STEWARD_PACE[getStewardTier(person)]
    look(firm(person, 5, 'downturn'), 2_000, (state) => {
      const { log } = state.automation.steward
      const newest = log[0]?.tick ?? 0
      if (newest === last) return
      expect(newest - lastTick).toBeGreaterThanOrEqual(every * TICKS_PER_DAY * 0.5)
      ;[changes, last, lastTick] = [changes + 1, newest, newest]
    })
    expect(changes).toBeLessThanOrEqual(STEWARD_PACE[getStewardTier(person)].most)
  }
})

test('rules of the player are never touched, and what the player touches is the player\'s', () => {
  const mine = done(toggleAutomationRule(done(addAutomationRule(firm(MASTER, 1, 'downturn'), 'stop-loss')), 'rule-1'))
  const [rule] = mine.automation.rules
  const after = look(withRecord(mine, rule!, 50, -0.05), 2_000)
  expect(after.automation.rules.find(({ id }) => id === 'rule-1')).toMatchObject({ enabled: true, threshold: 15 })
  // And nobody adds the same once more.
  expect(staffRules(after).some(({ play }) => play === 'cut-losses')).toBe(false)

  const theirs = look(firm(MASTER, 1, 'downturn'), 600)
  const { id, play } = staffRules(theirs)[0]!
  const owner = (state: GameState) => state.automation.rules.find((r) => r.id === id)?.staffId
  expect(owner(done(updateAutomationRuleThreshold(theirs, id, 12, true)))).toBe('se')
  expect(owner(done(updateAutomationRuleThreshold(theirs, id, 12)))).toBeUndefined()
  expect(owner(done(toggleAutomationRule(theirs, id)))).toBeUndefined()
  expect(owner(done(keepRule(theirs, id)))).toBeUndefined()

  // Locked means that the tuning of numbers leaves it alone, too.
  const kept = done(keepRule(theirs, id)).automation.rules.find((r) => r.id === id)!
  expect(kept.isFixed).toBe(true)
  expect(canTune(kept)).toBe(false)

  const gone = look(done(deleteAutomationRule(theirs, id)), 3_000)
  expect(gone.automation.steward.vetoed).toEqual([play])
  expect(staffRules(gone).some((r) => r.play === play)).toBe(false)
  expect(done(allowAllPlays(gone)).automation.steward.vetoed).toEqual([])
  expect(staffRules(look(done(setRuleStewardOn(firm(MASTER, 1, 'downturn'), false)), 1_000))).toEqual([])
})

test('a game with all of it runs, stays sound and survives a save', () => {
  const state = runDays(withShock(firm(MASTER, 4, 'downturn')), 60)
  expect(findBrokenNumbers(state)).toEqual([])
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))!
  expect(loaded.saveVersion).toBe(SAVE_VERSION)
  expect(loaded.commodities).toEqual(state.commodities)
  expect(loaded.automation.steward).toEqual(state.automation.steward)
  expect(loaded.automation.rules).toEqual(state.automation.rules)
})
