import { afterEach, expect, test } from 'vitest'
import { createTestPerson, withStaff } from '../balance/setups'
import { CLIENT_AWAY_MOST, CLIENT_PAUSE_DAYS, CLIENT_STAY_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { CLIENT_NATURES, CLIENT_PROMISES, FRIEND_TRUST } from '../src/data/regulars'
import { acceptClient, endClientJob, fireStaff, partWithClient, setClientPlan, type ActionResult } from '../src/engine/actions'
import { getForecast } from '../src/engine/clientForecast'
import { getPay, getTerms } from '../src/engine/clients'
import { runClients } from '../src/engine/clientStage'
import { getClientsView } from '../src/engine/clientsView'
import { getCircleRoom, getClientMind, getNextMoney } from '../src/engine/regulars'
import { runRegulars } from '../src/engine/regularStage'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { ClientOffer, GameState, KnownClient, StaffMember } from '../src/types/game'
import { findBrokenNumbers, runDays } from './helpers'

afterEach(() => setSwitchedOff())

const trader = (id: string, skill = 60, level = 30): StaffMember => ({ ...createTestPerson('trader', skill), id, name: id, level })
const offer = (id = 1, change: Partial<ClientOffer> = {}): ClientOffer => ({
  id, typeId: 'founder', name: `Client ${id}`, money: 60_000, sector: null, leavesTick: 1e9, ...change,
})
function firm(offers: ClientOffer[], ...staff: StaffMember[]): GameState {
  const fresh = withStaff(createInitialState(1), ...staff)
  // Nobody new comes, so that only what a test is about happens.
  return {
    ...fresh,
    firmPath: { ...fresh.firmPath, stageId: 'small-firm' },
    clients: { ...fresh.clients, nextId: 100, nextArrivalTick: 1e9, offers },
  }
}
const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

/** The only job ends now, and the money has gained so much. */
function endWith(state: GameState, gain: number): GameState {
  const job = state.clients.jobs[0]!
  const account = { ...state.accounts[job.accountId]!, cash: job.money * (1 + gain), holdings: {} }
  const ended = { ...state, accounts: { ...state.accounts, [job.accountId]: account }, tick: job.endsTick }
  return unwrap(endClientJob(ended, job.id))
}
const serve = (gain: number, promise?: string): GameState =>
  endWith(unwrap(acceptClient(firm([offer()], trader('good')), 1, 'good', promise)), gain)
const only = (state: GameState): KnownClient => state.clients.known[0]!
const withKnown = (state: GameState, change: Partial<KnownClient>): GameState => ({
  ...state, clients: { ...state.clients, known: [{ ...only(state), ...change }] },
})
/** Only the clients think, day after day. */
function wait(state: GameState, days: number): GameState {
  for (let i = 0; i < days; i++) state = runRegulars(runClients({ ...state, tick: state.tick - (state.tick % TICKS_PER_DAY) + TICKS_PER_DAY }))
  return state
}

test('only a client who was happy remembers the firm', () => {
  expect(serve(0.4).clients.known).toHaveLength(1)
  expect(serve(-0.2).clients.known).toEqual([])
  expect(only(serve(0.4))).toMatchObject({ jobs: 1, plan: { staffId: 'good', isOn: true } })
})

test('a client who is back brings more, and their trader goes alone', () => {
  const state = wait(withKnown(serve(0.4), { trust: 0.8, wealth: 1e9 }), CLIENT_PAUSE_DAYS + 1)
  const [job] = state.clients.jobs
  expect(job).toMatchObject({ staffId: 'good', knownId: 1 })
  expect(job!.money).toBeGreaterThan(getNextMoney(state, { ...only(state), trust: 0 }).money)
  // It ends where the trader can no longer make anything of it.
  expect(job!.money).toBeLessThan(1e9 * 0.1)
})

test('without a plan, or without the trader, the client waits for the player and is not angry', () => {
  const happy = withKnown(serve(0.4), { trust: 0.8 })
  const off = wait(unwrap(setClientPlan(happy, 1, { isOn: false })), CLIENT_PAUSE_DAYS + 1)
  expect(off.clients).toMatchObject({ jobs: [], offers: [{ knownId: 1 }] })
  const later = wait(off, CLIENT_STAY_DAYS + 1)
  expect(only(later).trust).toBe(only(off).trust)
  expect(only(later).nextTick).toBeGreaterThan(off.tick)

  const fired = wait(unwrap(fireStaff(happy, 'good')), CLIENT_PAUSE_DAYS + 1)
  expect(fired.clients.jobs).toEqual([])
  expect(fired.clients.offers).toHaveLength(1)
})

test('good results build trust and become normal, and bad ones do the opposite', () => {
  const again = (gain: number) => {
    const back = wait(withKnown(serve(0.4), { trust: 0.5, memory: 0.2, ask: 1.2 }), CLIENT_PAUSE_DAYS + 1)
    return only(endWith(back, gain))
  }
  const [good, bad] = [again(1), again(-0.05)]
  expect(good.trust).toBeGreaterThan(0.5)
  expect(good.ask).toBeGreaterThan(1.2)
  expect(bad.trust).toBeLessThan(0.5)
  expect(bad.ask).toBeLessThan(1.2)
  expect(good.wealth).toBeGreaterThan(bad.wealth)
})

test('a large promise pays more and is harder to keep', () => {
  const [careful, usual, bold] = CLIENT_PROMISES.map(({ id }) => id)
  const job = { ...offer(), promise: usual }
  const minGain = (promise?: string) => getTerms({ ...job, promise }).minGain!
  expect(minGain(careful)).toBeLessThan(minGain(usual))
  expect(minGain(bold)).toBeGreaterThan(minGain(usual))
  const pay = (promise: string | undefined, gain: number) => getPay({ ...job, promise }, { worth: 0, gain, marketGain: 0 })
  expect(pay(bold, 0.5)).toBeGreaterThan(pay(careful, 0.5))
  // Between the two wishes, only the small promise is kept.
  const between = (minGain(careful) + minGain(usual)) / 2
  expect(pay(careful, between)).toBeGreaterThan(0)
  expect(pay(bold, between)).toBe(0)
  expect(acceptClient(firm([offer()], trader('good')), 1, 'good', 'the moon').ok).toBe(false)
  expect(only(serve(0.6, bold)).trust).toBeGreaterThan(only(serve(0.6, careful)).trust)
})

test('a client who does better elsewhere stays away, and in the end for good', () => {
  let state = withKnown(serve(0.4), { trust: 0, memory: -0.5 })
  state = wait(state, CLIENT_PAUSE_DAYS + 1)
  expect(only(state)).toMatchObject({ away: 1 })
  expect(getClientsView(state)?.circle?.clients[0]?.elsewhere).toBeTruthy()
  state = wait(state, (CLIENT_PAUSE_DAYS + 1) * CLIENT_AWAY_MOST)
  expect(state.clients.known).toEqual([])
  expect(state.journal.some(({ kind }) => kind === 'clientGone')).toBe(true)
})

test('a full circle only takes somebody who trusts the firm more, and the player can make room', () => {
  const base = serve(0.4)
  const room = getCircleRoom(base)
  const fill = (trust: number): GameState => {
    const known = Array.from({ length: room }, (_, i) => ({ ...only(base), id: 50 + i, trust, nextTick: 1e9 }))
    const full = { ...base, clients: { ...base.clients, known, offers: [offer(2)] } }
    return endWith(unwrap(acceptClient(full, 2, 'good')), 0.4)
  }
  expect(fill(0.9).clients.known.map(({ id }) => id)).not.toContain(2)
  const taken = fill(0.01).clients.known.map(({ id }) => id)
  expect(taken).toContain(2)
  expect(taken).toHaveLength(room)
  expect(unwrap(partWithClient(fill(0.9), 50)).clients.known).toHaveLength(room - 1)
})

test('people differ, and the same client is always the same', () => {
  const state = serve(0.4)
  const natures = Array.from({ length: 60 }, (_, id) => getClientMind(state, id).nature?.id)
  expect(new Set(natures).size).toBe(CLIENT_NATURES.length)
  expect(getClientMind(state, 7)).toEqual(getClientMind(state, 7))
})

test('with the guest book, a happy client is back at once', () => {
  const host: StaffMember = { ...createTestPerson('clientManager', 80), id: 'host', name: 'host', items: ['guest-book'], perks: ['guest-book'] }
  const state = endWith(unwrap(acceptClient(firm([offer()], trader('good'), host), 1, 'good')), 0.4)
  expect(state.clients.offers.some(({ knownId }) => knownId === 1)).toBe(true)
})

test('a better trader should make more of the same money', () => {
  const [weak, strong] = [20, 80].map((skill) => getForecast(offer(), trader('x', skill), 1000))
  expect(strong!.expected).toBeGreaterThan(weak!.expected)
})

test('a save keeps what clients remember, and the switch turns it all off', () => {
  const state = runDays(withKnown(serve(0.4), { trust: FRIEND_TRUST }), CLIENT_PAUSE_DAYS + 40)
  expect(findBrokenNumbers(state)).toEqual([])
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))!
  expect(loaded.clients).toEqual(state.clients)
  const { known: _, ...old } = state.clients
  expect(migrateSave(JSON.parse(JSON.stringify({ ...state, clients: old })))?.clients.known).toEqual([])

  setSwitchedOff(['feature:regulars'])
  expect(serve(0.4).clients.known).toEqual([])
  expect(getClientsView(state)?.circle).toBeNull()
})
