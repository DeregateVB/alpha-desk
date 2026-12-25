import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { CLIENT_OFFERS, TICKS_PER_DAY } from '../src/data/config'
import { acceptClient, endClientJob, setServes } from '../src/engine/actions'
import { getClientsView } from '../src/engine/clientsView'
import { getPay, getTerms } from '../src/engine/clients'
import { getClientAttention, getClientSearch, getDeal, getPatience, MEETING, thankManager } from '../src/engine/clientTime'
import { planClientTime } from '../src/engine/clientTimeStage'
import { getClientTimeView, getServersView } from '../src/engine/clientTimeView'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getReportView } from '../src/engine/staffReportView'
import { setSwitchedOff } from '../src/engine/switches'
import type { ClientOffer, GameState, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const trader = (id: string, skill: number, serves = true): StaffMember => {
  const person = createTestPerson('trader', skill)
  return { ...person, id, name: id, level: 30, mandate: { ...person.mandate, serves } }
}
const manager = (setting = 0, change: Partial<StaffMember> = {}): StaffMember => ({
  ...createTestPerson('clientManager', 85), id: 'host', name: 'host', mandate: { budgetShare: 0.5, setting }, ...change,
})
const holding = (id: string) => manager(0, { items: [id], perks: [id] })
const offer = (id = 1, change: Partial<ClientOffer> = {}): ClientOffer => ({
  id, typeId: 'neighbour', name: `Client ${id}`, money: 60_000, sector: null, leavesTick: 1e9, ...change,
})
const firm = (offers: ClientOffer[], ...staff: StaffMember[]): GameState => {
  const fresh = withStaff(createInitialState(1), ...staff)
  const state: GameState = { ...fresh, firmPath: { ...fresh.firmPath, stageId: 'small-firm' } }
  return { ...state, clients: { ...state.clients, nextId: 100, offers } }
}

/** Only the client manager thinks, day after day. */
function think(state: GameState, days = 1): GameState {
  for (let i = 0; i < days; i++) state = planClientTime({ ...state, tick: state.tick - (state.tick % TICKS_PER_DAY) + TICKS_PER_DAY })
  return state
}
const force = (result: ReturnType<typeof acceptClient>): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

test('only traders with a tick are sent, and without one nobody goes', () => {
  const [good, better] = [trader('good', 60), trader('better', 80, false)]
  const state = think(firm([offer()], good, better, manager()))
  expect(state.clients.jobs.map(({ staffId }) => staffId)).toEqual(['good'])
  expect(state.clients.jobs[0]?.isTheirPick).toBe(true)
  expect(think(firm([offer()], better, manager()), 200).clients.jobs).toEqual([])
  expect(think(firm([offer()], good)).clients.jobs).toEqual([])
})

test('nobody goes to a client who pays less than the trader makes at home', () => {
  const state = firm([offer(1, { money: 2_000 })], trader('good', 60), manager())
  expect(think({ ...state, accounts: { ...state.accounts, firm: { ...state.accounts.firm, cash: 1_000_000 } } }, 200).clients.jobs).toEqual([])
})

test('a tick can change during a job and stays afterwards', () => {
  const state = force(setServes(think(firm([offer()], trader('good', 60), manager())), 'good', false))
  const ended = force(endClientJob(state, 1))
  expect(ended.staff[0]?.accountId).toBe('firm')
  expect(ended.staff[0]?.mandate.serves).toBe(false)
  expect(getServersView(ended)?.traders).toEqual([{ id: 'good', name: 'good', serves: false, isOnJob: false }])
  expect(setServes(state, 'host', true).ok).toBe(false)
})

test('the setting decides between size and number of clients', () => {
  const [small, usual, big] = [-1, 0, 1].map((setting) => getClientSearch(firm([], manager(setting))))
  expect(small!.size).toBeLessThan(usual!.size)
  expect(big!.size).toBeGreaterThan(usual!.size)
  expect(small!.arrivalDays).toBeLessThan(big!.arrivalDays)
  expect(usual!.arrivalDays).toBe(getClientSearch(firm([])).arrivalDays)
})

test('they bargain, and clients who get their time ask for less', () => {
  const host = manager()
  const sent = force(acceptClient(firm([offer()], trader('good', 60, false), host), 1, 'good'))
  const [job] = sent.clients.jobs
  expect(job?.deal).toBeGreaterThanOrEqual(getDeal(host))
  expect(job?.isTheirPick).toBeUndefined()
  expect(getPatience(host, 3)).toBeGreaterThan(getPatience(host, 1))

  const later = think(sent, 300)
  const looked = later.clients.jobs[0]!
  expect(getClientTimeView(later, host)?.attention).toBe(getClientAttention(host))
  expect(later.attention.people.host?.parts[MEETING] ?? later.attention.people.host?.parts[looked.accountId]).toBeDefined()
  const patient = { ...job!, patience: 0.3 }
  expect(getTerms(patient).minGain).toBeLessThan(getTerms({ typeId: job!.typeId }).minGain!)
  const almost = { worth: 0, gain: getTerms(patient).minGain! + 0.001, marketGain: 0 }
  expect(getPay({ ...job!, patience: 0 }, almost)).toBe(0)
  expect(getPay(patient, almost)).toBeGreaterThan(0)

  // Without anybody who looks after them, trust fades.
  const trusting = { ...later, staff: later.staff.filter(({ id }) => id !== 'host'), clients: { ...later.clients, jobs: [{ ...looked, patience: 0.3 }] } }
  expect(think(trusting, 30).clients.jobs[0]!.patience).toBeLessThan(0.3)
})

test('the items do what they say', () => {
  const job = force(acceptClient(firm([offer()], trader('good', 60), manager()), 1, 'good')).clients.jobs[0]!
  const thank = (host: StaffMember, offers: ClientOffer[] = []) => {
    const state = firm(offers, host)
    return thankManager({ ...state, clients: { ...state.clients, nextArrivalTick: 1e6 } }, job).clients
  }
  expect(thank(manager()).nextArrivalTick).toBe(1e6)
  expect(thank(holding('business-cards')).nextArrivalTick).toBeLessThan(1e6)
  // With a memory of their own, clients come back in `regulars.ts`.
  setSwitchedOff(['feature:regulars'])
  const [back] = thank(holding('guest-book')).offers
  expect(back).toMatchObject({ name: job.name, typeId: job.typeId, id: 100 })
  expect(back!.money).toBeGreaterThanOrEqual(job.money)
  const full = Array.from({ length: CLIENT_OFFERS }, (_, i) => offer(i + 2))
  expect(thank(holding('guest-book'), full).offers).toEqual(full)
  expect(getDeal(holding('gold-pen'))).toBeGreaterThan(getDeal(manager()))
})

test('the report card counts what clients pay', () => {
  let state = runDays(think(firm([offer(1, { money: 20_000 })], trader('good', 90), manager())), 2)
  // The money of the client has grown, and the job is over.
  const job = state.clients.jobs[0]!
  const account = state.accounts[job.accountId]!
  state = {
    ...state,
    accounts: { ...state.accounts, [job.accountId]: { ...account, cash: account.cash + 40_000 } },
    clients: { ...state.clients, jobs: [{ ...job, endsTick: state.tick }] },
  }
  state = force(endClientJob(state, 1))
  expect(state.clients.results[0]?.pay).toBeGreaterThan(0)
  const report = getReportView(state, state.staff.find(({ id }) => id === 'host')!)
  expect(report?.hits).toMatchObject({ right: 1, total: 1 })
  expect(report?.total?.brought).toBeGreaterThan(0)
})

test('a save keeps ticks, bargains and plans, and the switch turns it all off', () => {
  const state = runDays(firm([offer(), offer(2, { typeId: 'saver' })], trader('a', 60), trader('b', 80), trader('c', 50, false), manager()), 60)
  expect(state.clients.jobs.length).toBeGreaterThan(0)
  expect(findBrokenNumbers(state)).toEqual([])
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))!
  expect(loaded.attention).toEqual(state.attention)
  expect(loaded.clients.jobs).toEqual(state.clients.jobs)
  expect(loaded.staff.map(({ mandate }) => mandate.serves)).toEqual(state.staff.map(({ mandate }) => mandate.serves))
  expect(getClientsView(loaded)?.servers?.manager).toBe('host')

  setSwitchedOff(['feature:clientManagers'])
  expect(think(firm([offer()], trader('a', 60), manager())).clients.jobs).toEqual([])
  expect(getClientSearch(state).size).toBe(1)
})
