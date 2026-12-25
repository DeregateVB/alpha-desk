import {
  BANK_GAIN,
  CIRCLE_BY_MANAGER,
  CIRCLE_REPUTATION,
  CIRCLE_ROOM,
  CLIENT_ASK_RANGE,
  CLIENT_CREEP,
  CLIENT_OFFERS,
  CLIENT_PAUSE_DAYS,
  FAMILY_MONEY,
  FRIEND_CHANCE,
  GUEST_GROWTH,
  GUEST_MOST,
  HARD_WISH_PAY,
  INDEX_BELIEF,
  KNOWN_HISTORY,
  REGULAR_MONEY,
  REGULAR_PAY,
  TICKS_PER_DAY,
  TICKS_PER_YEAR,
  TRUST_GAIN,
  TRUST_LOSS,
  TRUST_OF_FRIENDS,
  TRUST_THANKS,
  TRUST_WORTH,
  WEALTH_FIRST,
  WEALTH_MOST,
} from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { CLIENT_NATURES, FRIEND_TRUST, PROMISES_BY_ID, USUAL_PROMISE } from '../data/regulars'
import type { ClientJob, ClientNature, ClientOffer, GameState, KnownClient, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { FIRM_ID, getClientAccountId, getEmployer } from './accounts'
import { getClientManager, getClientSearch, getClientSize } from './clientTime'
import { addOffer, getStrangers, getTrustedMoney, leavesAt, type JobStanding } from './clients'
import type { Option } from './decision'
import { getReputation } from './firmPath'
import { getBenchmarkPrice } from './fund'
import { getHandledMoney } from './handledMoney'
import { record } from './journal'
import { createRolls, nextUniform } from './rng'
import { getEffectiveness } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * Clients who remember the firm. After each job they know more: how far to trust it, what to
 * expect from it, and what their money made. `regularStage.ts` lets them think about it again
 * after a while, and sends the trader whom the player has picked for them.
 */

const toShare = (value: number): number => Math.min(1, Math.max(0, value))

/** What a client is like, and how well they judge what is good for them. Both follow from the game and their number. */
export function getClientMind({ seed }: Pick<GameState, 'seed'>, id: number): { nature: ClientNature | undefined; skill: number } {
  const roll = createRolls(`client-${seed}-${id}`)
  return { nature: CLIENT_NATURES[Math.floor(roll() * CLIENT_NATURES.length)], skill: 30 + 50 * roll() }
}

export const findKnown = ({ clients }: Pick<GameState, 'clients'>, id: number | undefined): KnownClient | undefined =>
  id === undefined ? undefined : clients.known.find((known) => known.id === id)

/** Working for them now, or asking for it. */
export const isHere = ({ clients: { jobs, offers } }: Pick<GameState, 'clients'>, { id }: Pick<KnownClient, 'id'>): boolean =>
  jobs.some(({ knownId }) => knownId === id) || offers.some(({ knownId }) => knownId === id)

/** How many clients who come back the firm can look after. It never sends somebody away for having fewer places. */
export function getCircleRoom(state: GameState): number {
  const manager = getClientManager(state)
  const byManager = manager ? (CIRCLE_BY_MANAGER * getEffectiveness(manager)) / getClientSize(manager) : 0
  return CIRCLE_ROOM + Math.floor(getReputation(state) / CIRCLE_REPUTATION) + Math.round(byManager)
}

/** The trader who goes by themselves. Undefined if the plan is off or they have left the firm. */
export function getPlannedTrader({ staff }: Pick<GameState, 'staff'>, { plan }: KnownClient): StaffMember | undefined {
  if (!plan.isOn || !isFeatureOn('regulars')) return undefined
  return staff.find((member) => member.id === plan.staffId && canDo(member, 'trade') && getEmployer(member.accountId) === FIRM_ID)
}

/** Whether somebody will go without the player, now or as soon as they are free. */
export function isPlanned(state: Pick<GameState, 'clients' | 'staff'>, { knownId }: Pick<ClientOffer, 'knownId'>): boolean {
  const known = findKnown(state, knownId)
  return known !== undefined && getPlannedTrader(state, known) !== undefined
}

/** Clients who need the player. */
export const countWaiting = (state: Pick<GameState, 'clients' | 'staff'>): number =>
  state.clients.offers.filter((offer) => !isPlanned(state, offer)).length

/** How much longer than usual an angry client keeps others away. */
export const getTalk = (state: GameState, { knownId, id }: Pick<ClientJob, 'knownId' | 'id'>): number =>
  isFeatureOn('regulars') ? (getClientMind(state, knownId ?? id).nature?.talk ?? 1) : 1

// Coming back --------------------------------------------------------------------------------

/** What they would bring now, and what they would bring if the firm could handle it. */
export function getNextMoney(state: GameState, known: KnownClient): { money: number; wanted: number } {
  const { trust, wealth, typeId } = known
  const wanted = wealth * (WEALTH_FIRST + (WEALTH_MOST - WEALTH_FIRST) * trust)
  const trader = getPlannedTrader(state, known)
  // They know who works for them, and what that person can do.
  const handles = trader ? getHandledMoney(trader, getClientAccountId(0)) : getTrustedMoney(state)
  const most = handles * (CLIENT_TYPES_BY_ID.get(typeId)?.size ?? 0) * (1 + REGULAR_MONEY * trust)
  return { money: Math.min(wanted, most), wanted }
}

/** What they pay, next to somebody who is here for the first time. */
export const getRegularRate = (known: KnownClient, nature: ClientNature | undefined): number =>
  (nature?.pay ?? 1) * (1 + REGULAR_PAY * known.trust + HARD_WISH_PAY * Math.max(0, known.ask - 1))

/**
 * What they would ask for now. What they got used to counts for as much money as at first, because
 * nobody invests more than they handle.
 */
export function getNextOffer(state: GameState, known: KnownClient, growth = 1): ClientOffer {
  return {
    id: state.clients.nextId,
    typeId: known.typeId,
    name: known.name,
    money: Math.round((getNextMoney(state, known).money * growth) / 100) * 100,
    sector: known.sector,
    leavesTick: leavesAt(state.tick),
    ask: known.ask / ((1 + REGULAR_MONEY * known.trust) * growth),
    rate: getRegularRate(known, getClientMind(state, known.id).nature),
    knownId: known.id,
  }
}

/** They are back. */
export function askAgain(state: GameState, known: KnownClient, growth = 1): GameState {
  const { clients } = state
  const offer = getNextOffer(state, known, growth)
  if (offer.money <= 0) return state
  const { elsewhere: _, ...back } = known
  return {
    ...state,
    clients: {
      ...clients,
      nextId: clients.nextId + 1,
      offers: [...clients.offers, offer],
      known: clients.known.map((other) => (other === known ? { ...back, away: 0 } : other)),
    },
  }
}

export type PlaceForMoney = 'firm' | 'index' | 'bank'

/** Where their money could go, by what it should make in a year. What the firm did counts more for whoever trusts it. */
export function getPlacesForMoney(state: GameState, known: KnownClient): Option<PlaceForMoney>[] {
  const years = Math.max(0.1, (state.tick - known.sinceTick) / TICKS_PER_YEAR)
  const index = known.marketPrice > 0 ? (getBenchmarkPrice(state) / known.marketPrice - 1) / years : 0
  return [
    { choice: 'firm', value: known.memory * (1 + known.trust) + TRUST_WORTH * known.trust, scale: INDEX_BELIEF, isKnown: true },
    { choice: 'index', value: Math.min(INDEX_BELIEF, Math.max(-INDEX_BELIEF, index)), scale: INDEX_BELIEF, isKnown: true },
    { choice: 'bank', value: BANK_GAIN, scale: 0, isKnown: true },
  ]
}

// Remembering --------------------------------------------------------------------------------

/** Brings a friend who has heard good things, if there is still a chair. */
function bringFriend(state: GameState, { name, trust }: KnownClient, nature: ClientNature | undefined): GameState {
  const { clients } = state
  const luck = nextUniform(clients.rngState)
  const rolled = { ...state, clients: { ...clients, rngState: luck.rngState } }
  const chance = FRIEND_CHANCE * trust * (nature?.friends ?? 1)
  if (luck.value >= chance || getStrangers(clients).length >= CLIENT_OFFERS) return rolled
  return { ...rolled, clients: { ...addOffer(rolled, getClientSearch(rolled), name), nextArrivalTick: clients.nextArrivalTick } }
}

/** Takes in somebody new. In a full circle, whoever trusts the firm least and is not here now makes room, or nobody does. */
function makePlace(state: GameState, newcomer: KnownClient): KnownClient[] | null {
  const { known } = state.clients
  if (known.length < getCircleRoom(state)) return known
  const least = known.filter((other) => !isHere(state, other)).sort((a, b) => a.trust - b.trust)[0]
  return least && least.trust < newcomer.trust ? known.filter((other) => other !== least) : null
}

/** After a job: what the client thinks of the firm now. Somebody new only comes back if they were happy or said thanks. */
export function remember(
  state: GameState, job: ClientJob, standing: JobStanding, { pay, isThanked }: { pay: number; isThanked: boolean },
): GameState {
  const type = CLIENT_TYPES_BY_ID.get(job.typeId)
  const before = findKnown(state, job.knownId)
  const isHappy = pay > 0
  if (!isFeatureOn('regulars') || !type || (!before && (job.knownId !== undefined || (!isHappy && !isThanked)))) return state

  const id = before?.id ?? job.id
  const { nature } = getClientMind(state, id)
  const promise = PROMISES_BY_ID.get(job.promise ?? USUAL_PROMISE)
  const swing = promise?.trust ?? 1
  const trust = before?.trust ?? (job.friendOf ? TRUST_OF_FRIENDS : 0)
  const step = (isHappy ? TRUST_GAIN * swing : TRUST_THANKS) * (nature?.gain ?? 1)
  const newTrust = isHappy || isThanked ? trust + (1 - trust) * step : trust * (1 - TRUST_LOSS * swing * (nature?.loss ?? 1))

  const years = Math.max(0.1, (state.tick - job.startTick) / TICKS_PER_YEAR)
  const yearly = standing.gain / years
  const ask = before?.ask ?? 1
  const usualGain = type.terms.minGain ?? 0
  const reached = usualGain > 0 ? standing.gain / usualGain : ask
  // A good result becomes the new normal, and a bad one brings them back to earth.
  const isMoved = isHappy ? reached > ask : !isThanked && reached < ask
  const newAsk = isMoved ? ask + CLIENT_CREEP * (isHappy ? (nature?.creep ?? 1) : 1) * (reached - ask) : ask

  const had = before?.wealth ?? job.money / WEALTH_FIRST
  const own = Math.max(0, had + job.money * standing.gain - pay)
  const staffName = state.staff.find(({ id: other }) => other === job.staffId)?.name ?? ''
  const known: KnownClient = {
    id,
    typeId: job.typeId,
    name: job.name,
    sector: job.sector,
    trust: toShare(newTrust),
    wealth: own,
    ask: Math.min(CLIENT_ASK_RANGE.max, Math.max(CLIENT_ASK_RANGE.min, newAsk)),
    memory: before ? (before.memory + yearly) / 2 : yearly,
    marketPrice: job.marketPrice,
    sinceTick: job.startTick,
    nextTick: state.tick + Math.round(CLIENT_PAUSE_DAYS * (nature?.pause ?? 1)) * TICKS_PER_DAY,
    away: 0,
    jobs: (before?.jobs ?? 0) + 1,
    earned: (before?.earned ?? 0) + pay,
    ...((before?.friendOf ?? job.friendOf) !== undefined && { friendOf: before?.friendOf ?? job.friendOf }),
    plan: before?.plan ?? { staffId: job.staffId, promise: job.promise ?? USUAL_PROMISE, isOn: true },
    history: [
      { tick: state.tick, staffName, gain: standing.gain, pay, ...(isThanked && { isThanked: true as const }) },
      ...(before?.history ?? []),
    ].slice(0, KNOWN_HISTORY),
  }
  // The family only brings more while the firm can make something of it. So nobody gets rich without end.
  const { money, wanted } = getNextMoney(state, known)
  if (isHappy && wanted < money * 2) known.wealth *= 1 + FAMILY_MONEY * known.trust * (nature?.family ?? 1)

  const others = before ? state.clients.known.filter((other) => other !== before) : makePlace(state, known)
  if (!others) return state
  let next: GameState = { ...state, clients: { ...state.clients, known: [...others, known] } }
  if (trust < FRIEND_TRUST && known.trust >= FRIEND_TRUST) {
    next = record(next, { kind: 'clientFriend', subjectId: String(id), label: known.name })
  }
  if (!isHappy) return next
  const manager = getClientManager(next)
  // Whoever has signed the guest book does not wait, and brings more than they had planned.
  if (manager && hasAbility(manager, 'guestBook')) {
    const usual = getNextMoney(next, known).money
    const most = Math.max(job.money, getTrustedMoney(next) * type.size * GUEST_MOST)
    next = askAgain(next, known, Math.max(1, Math.min(GUEST_GROWTH, most / Math.max(1, usual))))
  }
  return bringFriend(next, known, nature)
}
