import { afterEach, describe, expect, test } from 'vitest'
import { DESK_HORIZON_DAYS, REPORT_MIN_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { fireStaff } from '../src/engine/actions'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { getBrought, getSaved, noteCall, noteFound, noteInvited, updateStaffReports, watchCall } from '../src/engine/staffReports'
import { getReportView } from '../src/engine/staffReportView'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { runDays } from './helpers'

afterEach(() => setSwitchedOff())

function createPerson(role: StaffRole, skill = 50, id: string = role): StaffMember {
  const candidate = STAFF_CANDIDATES.find((model) => model.role === role)!
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, skill]))
  return { ...createStaffMember({ ...candidate, id, name: id, skills }, 'firm'), traits: [], perks: [] }
}

const withPeople = (...staff: StaffMember[]): GameState => ({ ...createInitialState(1), staff })

const assetId = 'spy' in createInitialState(1).assets ? 'spy' : Object.keys(createInitialState(1).assets)[0]!

const withPrice = (state: GameState, change: number): GameState => {
  const asset = state.assets[assetId]!
  return { ...state, assets: { ...state.assets, [assetId]: { ...asset, price: asset.price * change } } }
}

/** Only the reports go on, with this much money coming in and going out each day. */
function work(state: GameState, days: number, brought: number, paid: number): GameState {
  for (let day = 0; day < days; day++) {
    const staff = state.staff.map((member) => ({
      ...member,
      record: { ...member.record, grossAlpha: member.record.grossAlpha + brought, salary: member.record.salary + paid },
    }))
    state = updateStaffReports({ ...state, staff, tick: state.tick + TICKS_PER_DAY })
  }
  return state
}

const withCalls = (state: GameState, id: string, money = 1): GameState =>
  [1, 2, 3].reduce((next) => noteCall(next, id, assetId, money), state)

const read = (state: GameState, id: string) => getReportView(state, state.staff.find((member) => member.id === id)!)

describe('the verdict on somebody who brings money', () => {
  const start = updateStaffReports(withPeople(createPerson('trader')))
  const judge = (brought: number, paid: number, days = REPORT_MIN_DAYS * 1.2) =>
    read(withCalls(work(start, days, brought, paid), 'trader'), 'trader')?.verdict.text

  test('follows what they bring and cost', () => {
    expect(judge(10, 1)).toBe('Worth far more than their wage')
    expect(judge(2, 1)).toBe('Worth their wage')
    expect(judge(-2, 1)).toBe('Loses money lately')
  })

  test('waits until there is something to judge', () => {
    expect(judge(10, 1, 10)).toBe('Too early to say')
    expect(read(work(start, REPORT_MIN_DAYS * 1.2, 10, 1), 'trader')?.verdict.text).toBe('Too early to say')
  })

  test('knows when only the money is missing', () => {
    // Someone who handles far more than a new firm has, and brings half of the wage with it.
    const poor = { ...start, staff: [createPerson('trader', 95)] }
    const state = withCalls(work(poor, REPORT_MIN_DAYS * 1.2, 0.9, 1), 'trader')
    expect(read(state, 'trader')?.verdict.text).toBe('Too expensive for your size')
    const rich = { ...state, accounts: { ...state.accounts, firm: { ...state.accounts.firm!, cash: 1e9 } } }
    expect(read(rich, 'trader')?.verdict.text).toBe('Brings less than their wage')
  })

  test('shows money per minute', () => {
    const { lately } = read(withCalls(work(start, REPORT_MIN_DAYS * 1.2, 2, 1), 'trader'), 'trader')!
    expect(lately?.brought).toBeCloseTo(120, 0)
    expect(lately?.paid).toBeCloseTo(60, 0)
  })
})

test('a refused purchase counts by what the price did afterwards', () => {
  const call = { personId: 'riskOfficer', accountId: 'firm', assetId, side: -1 as const, amount: 1_000, costs: 4 }
  const start = updateStaffReports(withPeople(createPerson('riskOfficer')))
  // The same trader asks again, which is still one trade.
  const watched = watchCall(watchCall(start, call), call)
  expect(watched.staffReports.waiting).toHaveLength(1)
  const settle = (state: GameState) => updateStaffReports({ ...state, tick: state.tick + DESK_HORIZON_DAYS * TICKS_PER_DAY })

  const fallen = settle(withPrice(watched, 0.9))
  expect(getBrought(fallen, fallen.staff[0]!)).toBeCloseTo(104)
  expect(fallen.staffReports.waiting).toEqual([])
  expect(read(fallen, 'riskOfficer')).toMatchObject({ hits: { right: 1, total: 1 }, best: { ticker: expect.any(String) }, worst: null })

  const risen = settle(withPrice(watched, 1.1))
  expect(getBrought(risen, risen.staff[0]!)).toBeCloseTo(-96)
  // Refusing a sale is right when the price rises.
  expect(getSaved({ ...watched.staffReports.waiting[0]!, side: 1, costs: 0 }, withPrice(watched, 1.1))).toBeCloseTo(100)
})

test('people without a price say what they changed', () => {
  let state = updateStaffReports(withPeople(createPerson('hrManager'), createPerson('officeManager'), createPerson('trader')))
  expect(read(state, 'hrManager')?.verdict.text).toBe('Nothing found out yet')
  expect(read(state, 'officeManager')?.verdict.text).toBe('Little to do yet')
  state = noteInvited(noteFound(state, 'hrManager', 2), 'trader', 'hrManager')
  expect(read(state, 'hrManager')?.verdict.text).toBe('Found out 2 hidden sides and brought you 1 colleague')
  expect(read(state, 'hrManager')?.lately).toBeNull()
})

test('a second person for the same post is not needed', () => {
  const state = updateStaffReports(withPeople(createPerson('officeManager', 80, 'best'), createPerson('officeManager', 20, 'spare')))
  expect(read(state, 'spare')?.verdict.text).toBe('Not needed now')
  expect(read(state, 'best')?.verdict.text).not.toBe('Not needed now')
})

test('it only watches a real game, adds up, and survives a save', { tags: 'slow' }, () => {
  const start = withPeople(createPerson('trader', 20), createPerson('analyst'), createPerson('riskOfficer'))
  let days = 1_200
  let state = runDays(start, days)
  // Most calls are judged after a while, so on some days nothing waits.
  for (; state.staffReports.waiting.length === 0 && days < 2_000; days += 10) state = runDays(state, 10)
  const { people, waiting } = state.staffReports
  const { record } = state.staff[0]!
  expect(people.trader!.right + people.trader!.wrong).toBe(record.closedTrades)
  expect(people.riskOfficer!.right + people.riskOfficer!.wrong).toBeGreaterThan(0)
  expect(waiting.length).toBeGreaterThan(0)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.staffReports).toEqual(state.staffReports)

  // How much people want to earn in life follows from their reports, and a goal can decide a trade. So both games go without goals.
  setSwitchedOff(['feature:lifeGoals'])
  const counted = runDays(start, days)
  setSwitchedOff(['feature:lifeGoals', 'feature:reportCards'])
  // The firm next door counts for itself.
  const drop = ({ staffReports: _own, rivals, ...rest }: GameState) => ({
    ...rest,
    rivals: { ...rivals, list: rivals.list.map(({ firm: { staffReports: _theirs, ...firm }, ...rival }) => ({ ...rival, firm })) },
  })
  const without = drop(runDays(start, days))
  const withReports = drop(counted)
  expect(without).toEqual(withReports)
  setSwitchedOff()

  // Whoever leaves is forgotten on the next day.
  const fired = fireStaff(state, 'trader')
  expect(fired.ok && runDays(fired.state, 1).staffReports.people.trader).toBeUndefined()
})

test('a save from before starts to count now, and broken entries are dropped', () => {
  const { staffReports: _none, ...old } = work(withPeople(createPerson('trader')), 3, 1_000, 1)
  const loaded = migrateSave(JSON.parse(JSON.stringify(old)))!
  const next = updateStaffReports({ ...loaded, tick: loaded.tick + TICKS_PER_DAY })
  expect(next.staffReports.people.trader?.recent.brought).toBe(0)
  const broken = { ...old, staffReports: { people: { gone: {}, trader: null }, waiting: [null, { assetId: 'gone' }], invited: { a: 3 } } }
  const clean = migrateSave(JSON.parse(JSON.stringify(broken)))!.staffReports
  expect(clean).toMatchObject({ waiting: [], invited: {} })
  expect(Object.keys(clean.people)).toEqual(['trader'])
})
