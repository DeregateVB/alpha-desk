import { hireModel } from '../balance/grades'
import { expect, test } from 'vitest'
import { getBookMult } from '../src/engine/handledMoney'
import { FUND_LEAST_MONEY, FUND_MIN_FIRM_WORTH, FUND_QUARTER_DAYS } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { FIRM_ID, FUND_ID, setAccount } from '../src/engine/accounts'
import { closeFund, fireStaff, moveStaff, openFund } from '../src/engine/actions'
import type { ActionResult } from '../src/engine/actions'
import { getDeskCapacity, getTraderBudget } from '../src/engine/desk'
import { getFlowShare, getFundOffer, getFundWorth, getOwed, getUnitPrice } from '../src/engine/fund'
import { getFundView } from '../src/engine/fundView'
import { countSeatedStaff } from '../src/engine/office'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { createStaffMember } from '../src/engine/staffMember'
import type { FundReport, FundState, GameState } from '../src/types/game'
import { runDays } from './helpers'
import { getAccountWorth } from '../src/engine/worth'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const createFirm = (cash: number): GameState => {
  const state = createInitialState(3)
  return setAccount(state, { ...state.accounts.firm, cash })
}
/** Just enough for investors to trust it. */
const RICH = FUND_MIN_FIRM_WORTH
const open = (cash = RICH) => unwrap(openFund(createFirm(cash), 'Northlight'))

const trader = STAFF_CANDIDATES.find(({ role }) => role === 'trader')
if (!trader) throw new Error('No trader')
const withTrader = (state: GameState, budgetShare = 0.5): GameState => ({
  ...state,
  staff: [...state.staff, { ...createStaffMember(trader, FUND_ID), level: 9, mandate: { budgetShare } }],
})
const getFund = (state: GameState): FundState => {
  if (!state.fund) throw new Error('No fund')
  return state.fund
}
const fundCash = (state: GameState): number => state.accounts[FUND_ID]?.cash ?? 0
const report = (gain: number, marketGain = 0): FundReport =>
  ({ tick: 0, gain, marketGain, fees: 0, joined: 0, left: 0 })

test('only an established firm can open a fund, and only one', () => {
  expect(openFund(createFirm(RICH - 1), 'Northlight').ok).toBe(false)
  expect(openFund(createFirm(RICH), '  ').ok).toBe(false)

  const before = createFirm(RICH)
  const { money, licence } = getFundOffer(before)
  const state = open()
  expect(state.accounts.firm.cash).toBe(RICH - licence)
  expect(getFundWorth(state)).toBe(money)
  expect(getUnitPrice(state)).toBe(1)
  expect(openFund(state, 'Second').ok).toBe(false)
})

test('the first investors bring what the team can handle for them', () => {
  const team = (level: number) => ({ ...createFirm(RICH), staff: [{ ...createStaffMember(trader), level }] })
  expect(getFundOffer(team(1)).money).toBe(FUND_LEAST_MONEY)
  const master = team(99)
  expect(getFundOffer(master).money).toBeGreaterThan(FUND_LEAST_MONEY)
  const opened = unwrap(openFund(master, 'Northlight'))
  const moved = unwrap(moveStaff(opened, trader.id, FUND_ID))
  expect(getFundWorth(moved)).toBeCloseTo(getDeskCapacity(moved, FUND_ID))
})

test('a trader of the fund trades with its money and leaves that of the firm alone', () => {
  const state = runDays(withTrader(open()), 40)
  expect(state.desk.positions.length).toBeGreaterThan(0)
  expect(state.desk.positions.every(({ accountId }) => accountId === FUND_ID)).toBe(true)
  expect(state.accounts.firm.holdings).toEqual({})
  expect(state.accounts.firm.cash).toBe(RICH - getFundOffer(createFirm(RICH)).licence)
  expect(state.accounts[FUND_ID]?.upkeep.paidFromCash).toBeGreaterThan(0)
})

test('at the end of a quarter the firm gets its fees, exactly what the fund pays', () => {
  const opened = open()
  const state = runDays(opened, FUND_QUARTER_DAYS)
  const [first] = getFund(state).reports
  expect(first?.fees).toBeCloseTo((FUND_LEAST_MONEY * 0.02) / 4)
  expect(state.accounts.firm.cash - opened.accounts.firm.cash).toBeCloseTo(first?.fees ?? 0)
  // Nobody invested the money, so some investors leave at once.
  expect(first?.left).toBeGreaterThan(0)
  expect(fundCash(state)).toBeCloseTo(FUND_LEAST_MONEY - (first?.fees ?? 0) - (first?.left ?? 0))
})

test('a performance fee is due only above the best value so far', () => {
  const atPrice = (price: number, highest: number): GameState => {
    const state = open()
    const account = state.accounts[FUND_ID]
    if (!account) throw new Error('No account')
    const rich = setAccount(state, { ...account, cash: FUND_LEAST_MONEY * price })
    return runDays({ ...rich, fund: { ...getFund(rich), highestUnitPrice: highest } }, FUND_QUARTER_DAYS)
  }
  const feesOf = (state: GameState) => getFund(state).reports[0]?.fees ?? 0
  expect(feesOf(atPrice(1.1, 1.2))).toBeCloseTo((FUND_LEAST_MONEY * 1.1 * 0.02) / 4)
  expect(feesOf(atPrice(1.1, 1))).toBeCloseTo((FUND_LEAST_MONEY * 1.1 * 0.02) / 4 + FUND_LEAST_MONEY * 0.1 * 0.2)
})

test('investors join after good results, leave after bad ones, and never change the unit price', () => {
  expect(getFlowShare([])).toBe(0)
  expect(getFlowShare([report(0.05)])).toBeGreaterThan(0)
  expect(getFlowShare([report(-0.05)])).toBeLessThan(0)
  // Losing less than everyone else counts for something.
  expect(getFlowShare([report(-0.05, -0.1)])).toBeGreaterThan(getFlowShare([report(-0.05)]))

  const opened = withTrader(open())
  // Investors bring no more than the team can handle, and that takes experience.
  const good = { ...opened, staff: opened.staff.map((member) => ({ ...member, level: 99 })) }
  const fund = { ...getFund(good), reports: Array.from({ length: 8 }, () => report(0.1)) }
  const state = runDays({ ...good, fund }, FUND_QUARTER_DAYS)
  expect(getFund(state).reports[0]?.joined).toBeGreaterThan(0)
  expect(getUnitPrice(state)).toBeCloseTo(getFund(state).quarter.unitPrice)
})

test('a trader handles more money for investors, who bring no more than that', () => {
  const state = withTrader(open())
  const inFund = state.staff[0]
  if (!inFund) throw new Error('Nobody')
  const forFirm = getTraderBudget(state, { ...inFund, accountId: FIRM_ID }).handles
  const capacity = getDeskCapacity(state, FUND_ID)
  // Beginners handle no more for others than for the firm.
  expect(capacity).toBeCloseTo(forFirm * getBookMult(FUND_ID, inFund.level))
  expect(getBookMult(FUND_ID, 5)).toBe(1)
  expect(getBookMult(FUND_ID, 50)).toBeGreaterThan(5)

  const joinedWith = (level: number) => {
    const fund = { ...getFund(state), reports: Array.from({ length: 8 }, () => report(0.1)) }
    const team = state.staff.map((member) => ({ ...member, level }))
    return getFund(runDays({ ...state, staff: team, fund }, FUND_QUARTER_DAYS)).reports[0]?.joined
  }
  expect(joinedWith(1)).toBe(0)
  expect(joinedWith(99)).toBeGreaterThan(0)
})

test('traders sell when investors want more than the cash, even at rest', () => {
  const opened = withTrader(open(), 1)
  // Someone who can invest nearly all of it.
  const invested = runDays({ ...opened, staff: opened.staff.map((member) => ({ ...member, level: 99 })) }, 80)
  const units = getFund(invested).units
  const asked: GameState = {
    ...invested,
    staff: invested.staff.map((member) => ({ ...member, resting: true })),
    fund: { ...getFund(invested), unitsLeaving: units * 0.9 },
  }
  expect(getOwed(asked, FUND_ID)).toBeGreaterThan(fundCash(asked))
  const paid = runDays(asked, 40)
  expect(getFund(paid).unitsLeaving).toBe(0)
  expect(getOwed(paid, FUND_ID)).toBe(0)
  expect(paid.desk.trades.some(({ reason }) => reason === 'payout')).toBe(true)
})

test('people can change sides, but not their shares', () => {
  const hired = unwrap(hireModel(createFirm(RICH * 1.1), trader.id))
  const traded = runDays(hired, 40)
  expect(traded.desk.positions.length).toBeGreaterThan(0)
  expect(moveStaff(traded, trader.id, FUND_ID).ok).toBe(false)

  const opened = unwrap(openFund(traded, 'Northlight'))
  const moved = unwrap(moveStaff(opened, trader.id, FUND_ID))
  expect(moved.staff[0]?.accountId).toBe(FUND_ID)
  expect(moved.desk.positions).toEqual([])
  expect(moved.accounts.firm.holdings).toEqual(opened.accounts.firm.holdings)
  expect(countSeatedStaff(moved)).toBe(1)
  expect(moveStaff(moved, trader.id, 'nowhere').ok).toBe(false)
  expect(getFundView(moved)?.hasTrader).toBe(true)
})

test('the fund sells the shares of a trader who left', () => {
  const invested = runDays(withTrader(open()), 40)
  const state = runDays(unwrap(fireStaff(invested, trader.id)), 1)
  expect(state.accounts[FUND_ID]?.holdings).toEqual({})
})

test('closing gives investors their money and the firm its team', () => {
  const invested = runDays(withTrader(open()), 40)
  const closed = unwrap(closeFund(invested))
  expect(closed.fund).toBeNull()
  expect(closed.accounts[FUND_ID]).toBeUndefined()
  expect(closed.desk.positions).toEqual([])
  expect(closed.staff[0]?.accountId).toBe(FIRM_ID)
  expect(closed.accounts.firm.cash).toBe(invested.accounts.firm.cash)
})

test('a fund that investors have left closes by itself', { tags: 'slow', timeout: 180_000 }, () => {
  const opened = open()
  const account = opened.accounts[FUND_ID]
  if (!account) throw new Error('No account')
  // Most of them have left already.
  const units = FUND_LEAST_MONEY / 5
  let state: GameState = { ...setAccount(opened, { ...account, cash: units }), fund: { ...getFund(opened), units } }
  for (let i = 0; i < 60 && state.fund; i++) state = runDays(state, FUND_QUARTER_DAYS)
  expect(state.fund).toBeNull()
  expect(state.journal.some(({ kind }) => kind === 'fundClosed')).toBe(true)
})

test('a fund survives a reload, also with broken data', () => {
  const state = runDays(withTrader(open()), FUND_QUARTER_DAYS + 5)
  const saved = JSON.parse(JSON.stringify(state))
  expect(migrateSave(saved)).toEqual(state)

  const repaired = migrateSave({ ...saved, fund: 'broken' })
  const account = repaired?.accounts[FUND_ID]
  if (!repaired || !account) throw new Error('No fund')
  expect(getFundWorth(repaired)).toBeCloseTo(getAccountWorth(repaired, account))
  expect(migrateSave({ ...saved, accounts: { firm: saved.accounts.firm } })?.fund).toBeNull()
  const { fund: _none, ...old } = JSON.parse(JSON.stringify(createInitialState(1)))
  expect(migrateSave(old)?.fund).toBeNull()
})
