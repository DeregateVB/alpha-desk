import { expect, test } from 'vitest'
import { CLIENT_TYPES_BY_ID } from '../src/data/clients'
import { TICKS_PER_DAY } from '../src/data/config'
import { FIRM_MILESTONES, FIRM_STAGES } from '../src/data/firmStages'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { FIRM_ID, getAccount, getClientAccountId, setAccount } from '../src/engine/accounts'
import {
  acceptClient,
  assignStaff,
  endClientJob,
  fireStaff,
  moveStaff,
  setTraderBudget,
  type ActionResult,
} from '../src/engine/actions'
import { addOffer, getPay, readTerms } from '../src/engine/clients'
import { FUND_BENCHMARK_ID } from '../src/data/config'
import { getTraderBudget } from '../src/engine/desk'
import { getClientsView } from '../src/engine/clientsView'
import { catchUp, getFirmPathView, getReputation, getStage, hasStage } from '../src/engine/firmPath'
import { countSeatedStaff } from '../src/engine/office'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { getUpkeepBreakdown } from '../src/engine/upkeep'
import type { ClientOffer, GameState } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const people = STAFF_CANDIDATES.filter(({ role }) => role === 'trader').slice(0, 2)
const [trader] = people
if (!trader) throw new Error('No trader')

function createSmallFirm(cash = 40_000): GameState {
  const fresh = createInitialState(5)
  const state = setAccount(fresh, { ...fresh.accounts.firm, cash })
  const staff = people.map((person) => {
    const member = createStaffMember(person)
    return { ...member, record: { ...member.record, closedTrades: 30, goodTrades: 20 } }
  })
  return catchUp({ ...state, staff })
}

const offer: ClientOffer = {
  id: 7,
  typeId: 'founder',
  name: 'Brask',
  money: 30_000,
  sector: null,
  leavesTick: 1e9,
}
const withOffer = (state: GameState, change: Partial<ClientOffer> = {}): GameState => ({
  ...state,
  clients: { ...state.clients, nextId: 8, offers: [{ ...offer, ...change }] },
})
const onJob = (state = createSmallFirm()) => unwrap(acceptClient(withOffer(state), 7, trader.id))
const accountId = getClientAccountId(7)
const setClientCash = (state: GameState, cash: number): GameState => {
  const account = getAccount(state, accountId)
  if (!account) throw new Error('No account')
  return setAccount(state, { ...account, cash })
}
const atEnd = (state: GameState): GameState => ({ ...state, tick: state.clients.jobs[0]?.endsTick ?? 0 })

test('a firm moves up once it has reached all goals, and never falls back', () => {
  const start = createInitialState(5)
  expect(getStage(start).id).toBe(FIRM_STAGES[0].id)
  expect(getClientsView(start)).toBeNull()

  const grown = createSmallFirm()
  expect(hasStage(grown, 'small-firm')).toBe(true)
  const poor = catchUp({ ...setAccount(grown, { ...grown.accounts.firm, cash: 0 }), staff: [] })
  expect(hasStage(poor, 'small-firm')).toBe(true)
  expect(getReputation(poor)).toBe(getReputation(grown))
})

test('milestones count once and are noted in the journal', () => {
  const fresh = createInitialState(5)
  const state = runDays({ ...fresh, staff: people.map((person) => createStaffMember(person)) }, 2)
  const found = state.journal.filter(({ kind, subjectId }) => kind === 'milestone' && subjectId === 'team-1')
  expect(found).toHaveLength(1)
  expect(getReputation(state)).toBe(1)
})

test('there is always a next goal in sight', () => {
  expect(getFirmPathView(createSmallFirm()).upcoming.length).toBeGreaterThan(3)
  expect(new Set(FIRM_MILESTONES.map(({ id }) => id)).size).toBe(FIRM_MILESTONES.length)
})

test('clients come once the firm is known, and wait only for a while', () => {
  const state = runDays(createSmallFirm(), 100)
  expect(state.clients.offers.length).toBeGreaterThan(0)
  expect(new Set(state.clients.offers.map(({ typeId }) => typeId)).size).toBe(state.clients.offers.length)
  const late = runDays(withOffer(state, { leavesTick: state.tick }), 1)
  expect(late.clients.offers.some(({ id }) => id === 7)).toBe(false)
})

test('a trader works for the client with their money, keeps the seat and is paid by the firm', () => {
  const before = createSmallFirm()
  const state = onJob(before)
  expect(countSeatedStaff(state)).toBe(countSeatedStaff(before))
  expect(getUpkeepBreakdown(state)).toEqual(getUpkeepBreakdown(before))
  expect(getUpkeepBreakdown(state, accountId).total).toBe(0)
  expect(state.accounts.firm.cash).toBe(before.accounts.firm.cash)

  const later = runDays(state, 40)
  const trades = later.desk.positions.filter(({ traderId }) => traderId === trader.id)
  expect(trades.every((position) => position.accountId === accountId)).toBe(true)
  expect(later.desk.trades.some(({ traderId }) => traderId === trader.id)).toBe(true)
})

test('what a trader does for the firm waits until they are back', () => {
  const working = runDays(createSmallFirm(), 60)
  // Dividends go on while they are away, and only those.
  const getOwn = (state: GameState) => state.desk.positions.filter(({ traderId, accountId }) => traderId === trader.id && accountId === FIRM_ID).map(({ income: _income, ...rest }) => rest)
  const own = getOwn(working)
  expect(own.length).toBeGreaterThan(0)
  const later = runDays(onJob(working), 20)
  expect(getOwn(later)).toEqual(own)
  const back = unwrap(endClientJob(later, 7))
  expect(getOwn(back)).toEqual(own)
  expect(back.desk.positions.filter(({ traderId }) => traderId === trader.id)).toHaveLength(own.length)
})

test('on loan, a trader cannot be moved or told what to do', () => {
  const state = onJob()
  expect(assignStaff(state, trader.id, { scope: 'macro' }).ok).toBe(false)
  expect(setTraderBudget(state, trader.id, 0).ok).toBe(false)
  expect(moveStaff(state, trader.id, 'fund').ok).toBe(false)
  expect(acceptClient(withOffer(state, { id: 8 }), 8, trader.id).ok).toBe(false)
})

test('a happy client pays from their own money, and the trader does what they did before', () => {
  const before = createSmallFirm()
  const staff = before.staff.map((m) => ({ ...m, mandate: { budgetShare: 0.3 } }))
  const state = atEnd(setClientCash(onJob({ ...before, staff }), 40_000))
  const done = unwrap(endClientJob(state, 7))
  const share = CLIENT_TYPES_BY_ID.get('founder')?.gainShare ?? 0
  expect(done.accounts.firm.cash - state.accounts.firm.cash).toBeCloseTo(10_000 * share)
  expect(done.clients).toMatchObject({ served: 1, disappointed: 0, jobs: [] })
  expect(done.clients.bestGain).toBeCloseTo(1 / 3)
  expect(getAccount(done, accountId)).toBeUndefined()
  expect(done.staff[0]).toMatchObject({ accountId: FIRM_ID, mandate: { budgetShare: 0.3 } })
})

test('a client who did not get what they wanted pays nothing, and the next one takes longer', () => {
  const failed = unwrap(endClientJob(atEnd(setClientCash(onJob(), 30_500)), 7))
  expect(failed.clients).toMatchObject({ served: 0, disappointed: 1 })
  expect(failed.accounts.firm.cash).toBe(40_000)
  expect(failed.clients.nextArrivalTick).toBeGreaterThan(failed.tick + 100 * TICKS_PER_DAY)
})

test('a client says thank you when the market fell more, but only a real gain is paid', () => {
  const state = atEnd(setClientCash(onJob(), 29_000))
  const index = state.assets[FUND_BENCHMARK_ID]
  if (!index) throw new Error('No index')
  const crashed = { ...state, assets: { ...state.assets, [FUND_BENCHMARK_ID]: { ...index, price: index.price * 0.6 } } }
  const done = unwrap(endClientJob(crashed, 7))
  expect(done.accounts.firm.cash).toBe(40_000)
  expect(done.clients).toMatchObject({ served: 1, disappointed: 0, bestGain: 0 })
  expect(done.clients.results[0]).toMatchObject({ pay: 0, isThanked: true })
  expect(migrateSave(JSON.parse(JSON.stringify(done)))?.clients).toEqual(done.clients)
  // Whoever is called back early is no reason to say thank you.
  expect(unwrap(endClientJob({ ...crashed, tick: 0 }, 7)).clients.disappointed).toBe(1)
})

const USUAL = { arrivalDays: 1, size: 1 }

test('clients bring about what the best trader handles, and beginners get little', () => {
  const biggest = (level: number) => {
    const firm = createSmallFirm()
    let state = { ...firm, staff: firm.staff.map((member) => ({ ...member, level })) }
    const sizes = Array.from({ length: 12 }, () => {
      state = { ...state, clients: { ...addOffer(state, USUAL), offers: [] } }
      const { offers } = addOffer(state, USUAL)
      return offers[0]?.money ?? 0
    })
    return Math.max(...sizes)
  }
  expect(biggest(2)).toBeLessThan(100_000)
  expect(biggest(50)).toBeGreaterThan(biggest(2) * 20)
})

test('only somebody overconfident invests more than they handle for a client', () => {
  const sentAs = (traits: string[]) => {
    const firm = createSmallFirm()
    const staff = firm.staff.map((member) => ({ ...member, traits }))
    return unwrap(acceptClient(withOffer({ ...firm, staff }, { money: 1_000_000 }), 7, trader.id))
  }
  const limitOf = (state: GameState) => {
    const [member] = state.staff
    if (!member) throw new Error('Nobody')
    return getTraderBudget(state, member)
  }
  expect(limitOf(sentAs([])).limit).toBeLessThan(100_000)
  const bold = limitOf(sentAs(['overconfident']))
  expect(bold.limit).toBe(1_000_000)
  expect(bold.focus).toBeLessThan(0.2)
})

test('calling a trader back early or firing them brings no money', () => {
  const rich = setClientCash(onJob(), 60_000)
  expect(unwrap(endClientJob(rich, 7)).accounts.firm.cash).toBe(40_000)
  const fired = unwrap(fireStaff(rich, trader.id))
  expect(fired.accounts.firm.cash).toBe(40_000)
  expect(fired.clients.jobs).toEqual([])
  expect(getAccount(fired, accountId)).toBeUndefined()
})

test('a careful client leaves as soon as they have lost too much', () => {
  const state = unwrap(acceptClient(withOffer(createSmallFirm(), { typeId: 'saver' }), 7, trader.id))
  expect(runDays(setClientCash(state, 26_000), 1).clients.disappointed).toBe(1)
  expect(runDays(setClientCash(state, 29_500), 1).clients.jobs).toHaveLength(1)
})

test('terms compare with the index fund where the client wants that', () => {
  const { terms = {}, fee = 0, gainShare = 0 } = CLIENT_TYPES_BY_ID.get('skeptic') ?? {}
  const standing = { worth: 0, gain: 0.1, marketGain: 0.2 }
  expect(readTerms(terms, standing).map(({ isMet }) => isMet)).toEqual([true, false])
  expect(getPay({ typeId: 'skeptic', money: 1_000 }, standing)).toBe(0)
  expect(getPay({ typeId: 'skeptic', money: 1_000 }, { ...standing, marketGain: 0 })).toBeCloseTo(1_000 * (fee + 0.1 * gainShare))
})

test('a save keeps jobs and offers, and brings a trader back whose client is gone', () => {
  const state = runDays(onJob(runDays(createSmallFirm(), 60)), 20)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.clients).toEqual(state.clients)
  expect(loaded?.firmPath).toEqual(state.firmPath)
  expect(loaded?.desk.positions).toEqual(state.desk.positions)

  const broken = migrateSave(JSON.parse(JSON.stringify({ ...state, clients: null })))
  expect(broken?.staff[0]?.accountId).toBe(FIRM_ID)
  expect(Object.keys(broken?.accounts ?? {})).toEqual([FIRM_ID])
})

test('an older firm starts where it has come already, without news about it', () => {
  const { firmPath: _path, clients: _clients, ...old } = createSmallFirm(2_000_000)
  const loaded = migrateSave(JSON.parse(JSON.stringify(old)))
  expect(loaded && hasStage(loaded, 'small-firm')).toBe(true)
  expect(loaded?.firmPath.milestones).toContain('worth-1m')
  expect(loaded?.journal).toEqual(old.journal)
})
