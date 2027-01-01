import { afterEach, expect, test } from 'vitest'
import { createTestPerson, startGame, withCash, withStaff } from '../balance/setups'
import { RULE_PRESETS, RULE_TEMPLATES_BY_ID } from '../src/data/automation'
import { MAX_AUTOMATION_RULES, TICKS_PER_DAY } from '../src/data/config'
import { DELIVERY_DAYS, DELIVERY_SHARES } from '../src/data/deliveries'
import { TEAM_PLACES } from '../src/data/teams'
import {
  addAutomationRule,
  addRulePreset,
  buyAsset,
  openTeam,
  setDeliveryShare,
  setRuleMainOnly,
  toggleAutomationRule,
  updateAutomationRule,
  updateAutomationRuleThreshold,
  type ActionResult,
} from '../src/engine/actions'
import { planRule, runAutomation } from '../src/engine/automation'
import { getTeamRuleId } from '../src/engine/automationRule'
import { updateCommodities } from '../src/engine/commodities'
import { getDeliveriesView, runDeliveries } from '../src/engine/deliveries'
import { getDeliveriesWorth } from '../src/engine/deliveryWorth'
import { updateGoods } from '../src/engine/goodsMarket'
import { updateMacro } from '../src/engine/macro'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { getBrought, getTradeResult, updateStaffReports } from '../src/engine/staffReports'
import { getReportView } from '../src/engine/staffReportView'
import { createInitialState, SAVE_VERSION } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import { giveMoney } from '../src/engine/teams'
import { getTeamRuleViews, runTeamRules } from '../src/engine/teamRules'
import { getRivalWorth } from '../src/engine/rivals'
import { getAccountWorth } from '../src/engine/worth'
import type { AccountId, DeskPosition, GameState } from '../src/types/game'

afterEach(() => setSwitchedOff())

const done = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const person = (role: 'trader' | 'deskLeader', id: string, skill = 60) => ({ ...createTestPerson(role, skill), id, name: id })
const reload = (state: GameState): GameState => migrateSave(JSON.parse(JSON.stringify(state)))!

/** One trade of somebody, with a price that is this much above or below what it cost. */
function withTrade(state: GameState, traderId: string, accountId: AccountId, assetId: string, gain: number, daysAgo = 0): GameState {
  const { price } = state.assets[assetId]!
  const shares = 100
  const position: DeskPosition = { traderId, accountId, assetId, shares, costBasis: (shares * price) / (1 + gain), costs: 0, openedTick: state.tick - daysAgo * TICKS_PER_DAY, research: null }
  const account = state.accounts[accountId]!
  return {
    ...state,
    accounts: { ...state.accounts, [accountId]: { ...account, holdings: { ...account.holdings, [assetId]: { shares, costBasis: position.costBasis } } } },
    desk: { ...state.desk, positions: [...state.desk.positions, position] },
  }
}
const start = (): GameState => ({ ...withStaff(withCash(startGame(5), 1_000_000), person('trader', 'ada')), tick: 20_000 * TICKS_PER_DAY })
const STOCK = 'adx'
/** Rules are only asked now and then. This is such a moment. */
const check = (state: GameState): GameState => runAutomation({ ...state, automation: { ...state.automation, checkProgress: 1_000 } }, 0, getModifiers(state))
const plan = (state: GameState, index = 0) => planRule(state, { ...state.automation.rules[index]!, enabled: true }, getModifiers(state))

// Sets of rules ----------------------------------------------------------------------------

test('each set only uses rules that exist, arrives switched off and fits whole or not at all', () => {
  for (const { id, templates } of RULE_PRESETS) {
    expect(templates.every((templateId) => RULE_TEMPLATES_BY_ID.has(templateId))).toBe(true)
    const state = done(addRulePreset(createInitialState(1), id))
    expect(state.automation.rules).toHaveLength(templates.length)
    expect(state.automation.rules.every(({ enabled, staffId }) => !enabled && staffId === undefined)).toBe(true)
    expect(reload(state).automation.rules).toEqual(state.automation.rules)
  }
  let full = createInitialState(1)
  for (let i = 1; i < MAX_AUTOMATION_RULES; i++) full = done(addAutomationRule(full, 'take-profit'))
  expect(addRulePreset(full, 'gains').ok).toBe(false)
  expect(addRulePreset(full, 'dividends').ok).toBe(true)
  expect(addRulePreset(full, 'nothing').ok).toBe(false)
})

test('the gains taker sells half, notes it under the rule and then waits', () => {
  const ready = done(toggleAutomationRule(done(addAutomationRule(withTrade(start(), 'ada', 'firm', STOCK, 0.12), 'gains-taker')), 'rule-1'))
  const next = check(ready)
  expect(next.desk.positions[0]!.shares).toBeCloseTo(50, 0)
  expect(next.automation.log[0]).toMatchObject({ ruleId: 'rule-1', actionType: 'sell', traderName: 'ada' })
  expect(next.automation.results.open).toHaveLength(1)
  expect(plan(next).status).toBe('cooldown')
})

test('the loser review closes what has been below its cost for long, and nothing else', () => {
  const review = (gain: number, days: number) => plan(done(addAutomationRule(withTrade(start(), 'ada', 'firm', STOCK, gain, days), 'stale-loser')))
  expect(review(-0.02, 300).status).toBe('ready')
  expect(review(-0.02, 100).status).toBe('watching')
  expect(review(0.05, 300).status).toBe('watching')
})

test('the covered sweep only invests dividends while they pay enough of the costs', () => {
  const begun = start()
  const state = done(addAutomationRule({ ...begun, staff: begun.staff.map((member) => ({ ...member, salaryPerMinute: 100 })) }, 'covered-sweep'))
  const cash = { ...state, accounts: { ...state.accounts, firm: { ...state.accounts.firm, sweepableDividends: 5_000 } } }
  expect(plan(cash).status).toBe('watching')
  const rich = done(buyAsset(withCash({ ...cash, staff: [] }, 1_000_000), STOCK, 1))
  const swept = { ...rich, accounts: { ...rich.accounts, firm: { ...rich.accounts.firm, sweepableDividends: 5_000 } } }
  expect(plan(swept).status).toBe('ready')
})

// Extra teams -------------------------------------------------------------------------------

function withTeam(skill = 99): { state: GameState; accountId: AccountId } {
  const place = TEAM_PLACES[0]!
  const firm = withStaff(withCash(startGame(5), 50_000_000), person('trader', 'ada'), { ...person('deskLeader', 'chief', skill), level: 80 })
  const opened = done(openTeam({ ...firm, tick: 20_000 * TICKS_PER_DAY, office: { ...firm.office, tierId: place.fromOffice } }, place.id, 'Second desk', 'chief'))
  const team = opened.teams.list[0]!
  const funded = giveMoney(opened, team, 1_000_000)
  return { state: { ...funded, staff: [...funded.staff, { ...person('trader', 'bo'), accountId: team.accountId }] }, accountId: team.accountId }
}

test('a chief decides on each selling rule, with a reason, and it runs on the money of the team alone', () => {
  const { state, accountId } = withTeam()
  let ready = withTrade(state, 'bo', accountId, STOCK, 0.3)
  for (const id of ['take-profit', 'downturn-hedge']) ready = done(addAutomationRule(ready, id))
  for (const { id } of ready.automation.rules) ready = done(toggleAutomationRule(ready, id))
  const mods = getModifiers(ready)
  const looked = runTeamRules(ready, 0, mods)
  const views = getTeamRuleViews(looked, accountId)
  // Hedges are bought once, for the firm.
  expect(views.map(({ id }) => id)).toEqual(['rule-1'])
  expect(views[0]!.why.length).toBeGreaterThan(10)

  const force = (on: boolean): GameState => {
    const rules = { ...looked.automation.teams[accountId]!.rules }
    rules['rule-1'] = { ...rules['rule-1']!, on }
    return { ...looked, automation: { ...looked.automation, rules: looked.automation.rules.slice(0, 1), teams: { [accountId]: { nextTick: Infinity, rules } } } }
  }
  const left = check(force(false))
  expect(left.desk.positions).toHaveLength(1)
  let ran = force(true)
  // The chief may hold an order back for a while, which is the point of having one.
  for (let i = 0; i < 400 && ran.desk.positions.length > 0; i++) ran = check({ ...ran, tick: ran.tick + TICKS_PER_DAY, engineering: { ...ran.engineering, held: [] } })
  expect(ran.desk.positions).toHaveLength(0)
  expect(ran.automation.log[0]!.ruleId).toBe(getTeamRuleId('rule-1', accountId))
  expect(ran.automation.teams[accountId]!.rules['rule-1']!.runs).toBe(1)
  // The main team has neither the money nor the run.
  expect(ran.automation.rules[0]!.runs).toBe(0)
  expect(ran.accounts.firm.cash).toBe(looked.accounts.firm.cash)
  expect(ran.companies).toBe(looked.companies)
  expect(reload(ran).automation.teams[accountId]!.rules).toEqual(ran.automation.teams[accountId]!.rules)
})

test('"main team only" takes a rule away from chiefs, and leaves everything else about it alone', () => {
  const { state, accountId } = withTeam()
  const ready = done(toggleAutomationRule(done(addAutomationRule(state, 'stop-loss')), 'rule-1'))
  const mods = getModifiers(ready)
  const looked = runTeamRules(ready, 0, mods)
  expect(getTeamRuleViews(looked, accountId)).toHaveLength(1)
  const kept = done(setRuleMainOnly(looked, 'rule-1', true))
  expect(getTeamRuleViews(kept, accountId)).toHaveLength(0)
  expect(kept.automation.rules[0]).toEqual({ ...looked.automation.rules[0], isMainOnly: true })
  expect(reload(kept).automation.rules[0]!.isMainOnly).toBe(true)
  expect(done(setRuleMainOnly(kept, 'rule-1', false)).automation.rules).toEqual(looked.automation.rules)
  // A rule of staff stays theirs, because this says nothing about the main team.
  const staffs = { ...looked, automation: { ...looked.automation, rules: looked.automation.rules.map((rule) => ({ ...rule, staffId: 'eng', play: 'cut-losses' })) } }
  expect(done(setRuleMainOnly(staffs, 'rule-1', true)).automation.rules[0]!.staffId).toBe('eng')
  // Any real change makes it the player's.
  expect(done(updateAutomationRuleThreshold(staffs, 'rule-1', 7)).automation.rules[0]!.staffId).toBeUndefined()
  expect(done(updateAutomationRule(staffs, 'rule-1', { size: 50 })).automation.rules[0]!.staffId).toBeUndefined()
})

// Delivery contracts -------------------------------------------------------------------------

const withShock = (state: GameState, push = -0.35): GameState => ({
  ...state,
  goods: { ...state.goods, oil: { ...state.goods.oil!, price: 1.4 } },
  commodities: { ...state.commodities, shocks: [{ goodId: 'oil', title: 'New fields open', push, endsTick: state.tick + 900 * TICKS_PER_DAY }] },
})
const masters = (): GameState => withShock(withStaff(withCash(start(), 1_000_000), { ...person('trader', 'ada', 99), level: 300 }))
const day = (state: GameState, days = 1): GameState => runDeliveries({ ...state, tick: state.tick + days * TICKS_PER_DAY }, 0, getModifiers(state))

test('a master sells dear oil, pays a deposit from the firm alone and can never lose more', () => {
  const before = masters()
  const open = day(before)
  const contract = open.deliveries!.contracts.find(({ goodId }) => goodId === 'oil')!
  expect(contract).toMatchObject({ side: -1, traderName: 'ada' })
  const paid = open.deliveries!.contracts.reduce((sum, { deposit }) => sum + deposit, 0)
  expect(before.accounts.firm.cash - open.accounts.firm.cash).toBeCloseTo(paid)
  expect(paid).toBeLessThanOrEqual(getAccountWorth(before, before.accounts.firm) * open.deliveries!.share + 0.01)
  expect(open.companies).toBe(before.companies)
  expect(getDeliveriesView(open)!.contracts[0]!.why).toContain('new fields open')
  // The deposit still counts as money of the firm, and nowhere else.
  expect(getAccountWorth(open, open.accounts.firm)).toBeGreaterThan(getAccountWorth(before, before.accounts.firm) * 0.98)
  expect(getDeliveriesWorth(open, 'fund')).toBe(0)
  expect(reload(open).deliveries).toEqual(open.deliveries)

  const set = (price: number) => ({ ...open, deliveries: { ...open.deliveries!, share: 0, contracts: [contract] }, goods: { ...open.goods, oil: { ...open.goods.oil!, price } } })
  const lost = day(set(40), DELIVERY_DAYS + 1)
  expect(lost.deliveries!.results[0]!.gain).toBeCloseTo(-contract.deposit)
  expect(lost.accounts.firm.cash).toBeCloseTo(open.accounts.firm.cash)
  const won = day(set(0.01), DELIVERY_DAYS + 1)
  expect(won.accounts.firm.cash).toBeCloseTo(open.accounts.firm.cash + 2 * contract.deposit)
  expect(getBrought(won, won.staff[0]!)).toBeCloseTo(contract.deposit)
  expect(won.deliveries!.contracts).toHaveLength(0)
})

test('nobody agrees on contracts with no money, no leave or while it is switched off, but old ones still end', () => {
  const none = (state: GameState) => expect(day(state).deliveries!.contracts).toHaveLength(0)
  none(withCash(masters(), 2_000))
  none(done(setDeliveryShare(masters(), 0)))
  none({ ...masters(), staff: [] })
  expect(setDeliveryShare(masters(), 0.9).ok).toBe(false)
  expect(DELIVERY_SHARES).toContain(0)
  const open = day(masters())
  setSwitchedOff(['feature:deliveries'])
  none(masters())
  expect(day(open, DELIVERY_DAYS + 1).deliveries!.contracts).toHaveLength(0)
})

test('a contract that cannot be read gives its deposit back, and a rival never sees those of the player', () => {
  const open = day(masters())
  const [first] = open.deliveries!.contracts
  const broken = { ...open, deliveries: { ...open.deliveries!, contracts: [{ ...first!, goodId: 'moon-dust' }] } }
  expect(reload(broken).accounts.firm.cash).toBeCloseTo(open.accounts.firm.cash + first!.deposit)
  const rival = open.rivals.list[0]
  if (rival) expect(getRivalWorth(open, rival.firm)).toBe(getRivalWorth({ ...open, deliveries: null }, rival.firm))
})

test('a master wins more with contracts than a beginner', () => {
  /** Gain per dollar of deposit, while only the prices of raw materials move. */
  const play = (skill: number, level: number): number => {
    let [gain, deposits] = [0, 0]
    for (let seed = 1; seed <= 5; seed++) {
      const crew = Array.from({ length: 40 }, (_, i) => ({ ...person('trader', `t${i}`, skill), level }))
      let state = withStaff(withCash(createInitialState(seed), 10_000_000), ...crew)
      const mods = getModifiers(state)
      for (let i = 1; i <= 252 * 8; i++) {
        state = { ...state, tick: i * TICKS_PER_DAY }
        state = runDeliveries(updateGoods(updateCommodities(updateMacro(state, 0, mods), 0, mods), 0, mods), 0, mods)
        for (const result of state.deliveries!.results) {
          if (result.tick !== state.tick) continue
          gain += result.gain
          deposits += result.deposit
        }
      }
    }
    return gain / deposits
  }
  expect(play(200, 260)).toBeGreaterThan(play(15, 1) + 0.05)
}, 60_000)

// Dividends -----------------------------------------------------------------------------------

test('dividends count in what somebody brought, next to a trade result without them', () => {
  const state = start()
  const ada = { ...state.staff[0]!, record: { ...state.staff[0]!.record, dividends: 900, grossAlpha: -200, tradingCosts: 50 } }
  const paid = { ...state, staff: [ada] }
  expect(getTradeResult(paid, ada)).toBe(-250)
  expect(getBrought(paid, ada)).toBe(650)
  let next = updateStaffReports(state)
  next = updateStaffReports({ ...next, tick: next.tick + TICKS_PER_DAY, staff: [ada] })
  const { recent } = next.staffReports.people.ada!
  expect(recent.dividends).toBeCloseTo(900)
  expect(recent.brought).toBeCloseTo(650)
  const known = { ...next, staffReports: { ...next.staffReports, people: { ada: { ...next.staffReports.people.ada!, right: 30, wrong: 20, recent: { brought: 650, dividends: 900, paid: 100, days: 900 } } } } }
  const report = getReportView(known, ada)!
  expect(report.reason).toBe('Dividends carry it: the trades alone lose money.')
  expect(report.lately!.dividends).toBeGreaterThan(report.lately!.brought)
})

// Older saves ------------------------------------------------------------------------------------

test('a save from before all of this loads under the same version, and old dividends do not count as new', () => {
  expect(SAVE_VERSION).toBe(11)
  const state = start()
  const ada = { ...state.staff[0]!, record: { ...state.staff[0]!.record, dividends: 9_000 } }
  const raw = JSON.parse(JSON.stringify(updateStaffReports({ ...state, staff: [ada] }))) as Record<string, any>
  delete raw.deliveries
  delete raw.automation.teams
  const report = raw.staffReports.people.ada
  delete report.recent.dividends
  delete report.seen.dividends
  report.seen.brought -= 9_000
  const loaded = migrateSave(raw)!
  expect(loaded.deliveries).toMatchObject({ contracts: [], share: 0.05 })
  expect(loaded.automation.teams).toEqual({})
  const next = updateStaffReports({ ...loaded, tick: loaded.tick + TICKS_PER_DAY })
  expect(next.staffReports.people.ada!.recent.brought).toBeCloseTo(0, 0)
  expect(next.staffReports.people.ada!.recent.dividends).toBe(0)
})
