import {
  CLIENT_BIG_ASK,
  CLIENT_MIN_TRUST,
  CLIENT_MONEY_PER_REPUTATION,
  CLIENT_MONEY_SPREAD,
  CLIENT_REPUTATION_MOST,
  CLIENT_STAY_DAYS,
  TICKS_PER_DAY,
} from '../data/config'
import { CLIENT_NAMES, CLIENT_TYPES, CLIENT_TYPES_BY_ID } from '../data/clients'
import { PROMISES_BY_ID } from '../data/regulars'
import { SECTORS } from '../data/sectors'
import type {
  ClientJob,
  ClientOffer,
  ClientsState,
  ClientTerms,
  GameState,
  StaffAssignment,
  StaffMember,
} from '../types/game'
import { FIRM_ID, getAccount, getClientAccountId, getEmployer } from './accounts'
import { getReputation, hasStage } from './firmPath'
import { getBenchmarkPrice } from './fund'
import { getHandledMoney } from './handledMoney'
import { nextUniform } from './rng'
import { getAccountWorth } from './worth'
import { onlyOn } from './switches'
import { canDo } from './staffTasks'

/**
 * Clients who give the firm money for a while. One trader is lent to each: they work with
 * the client's own account, so the desk trades for them like for everyone else. Their
 * trades for the firm wait meanwhile, and the firm goes on paying them. The actions
 * `acceptClient` and `endClientJob` start and end a job, and `clientStage.ts` runs it.
 */

/** The stage in which clients start to come. */
const CLIENT_STAGE = 'small-firm'

export const createClients = (seed: number): ClientsState => ({
  // Mixed, so that clients do not follow the same numbers as the market.
  rngState: (seed ^ 0x3c6ef372) >>> 0,
  nextId: 1,
  nextArrivalTick: 0,
  offers: [],
  jobs: [],
  known: [],
  served: 0,
  disappointed: 0,
  earned: 0,
  bestGain: 0,
  results: [],
})

export const hasClients = (state: Pick<GameState, 'firmPath'>): boolean => hasStage(state, CLIENT_STAGE)

export const findJobOf = (state: Pick<GameState, 'clients'>, staffId: string): ClientJob | undefined =>
  state.clients.jobs.find((job) => job.staffId === staffId)

/** How clients find the firm. `clientTime.ts` knows what a client manager changes about it. */
export interface ClientSearch {
  /** Days until the next one can come. */
  arrivalDays: number
  /** How much money they bring, next to what is usual. */
  size: number
  /** What they pay, next to what is usual. Missing: 1. */
  rate?: number
}

/** When somebody who asks today stops waiting for an answer. */
export const leavesAt = (tick: number): number => tick + CLIENT_STAY_DAYS * TICKS_PER_DAY

/** Those who wait and are here for the first time. Whoever is back takes no place away from them. */
export const getStrangers = ({ offers }: Pick<ClientsState, 'offers'>): ClientOffer[] =>
  offers.filter(({ knownId }) => knownId === undefined)

/** Someone new asks for help. Better known firms hear from richer people. */
export function addOffer(state: GameState, { arrivalDays, size, rate }: ClientSearch, friendOf?: string): ClientsState {
  let { rngState } = state.clients
  const roll = () => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const pick = <T>(list: readonly T[]): T | undefined => list[Math.floor(roll() * list.length)]

  const { clients, tick } = state
  const reputation = getReputation(state)
  // Never the same kind twice at once, so there is always a choice.
  const type = pick(
    onlyOn('client', CLIENT_TYPES).filter(
      ({ id, minReputation }) =>
        minReputation <= reputation && !getStrangers(clients).some(({ typeId }) => typeId === id),
    ),
  )
  const nextArrivalTick = tick + Math.round(arrivalDays * TICKS_PER_DAY)
  if (!type) return { ...clients, rngState, nextArrivalTick }
  // Two people with one name would be hard to tell apart.
  const isTaken = (name: string) => [clients.offers, clients.jobs, clients.known].some((list) => list.some((other) => other.name === name))
  const spread = 1 + CLIENT_MONEY_SPREAD * (2 * roll() - 1)
  const fame = Math.min(CLIENT_REPUTATION_MOST, (1 + CLIENT_MONEY_PER_REPUTATION) ** reputation)
  const money = getTrustedMoney(state) * type.size * fame * spread * size
  const offer: ClientOffer = {
    id: clients.nextId,
    typeId: type.id,
    name: pick(CLIENT_NAMES.filter((name) => !isTaken(name))) ?? type.name,
    money: Math.round(money / 100) * 100,
    sector: type.isSectorOnly ? (pick(SECTORS)?.id ?? null) : null,
    leavesTick: leavesAt(tick),
    // Nobody can invest so much at once, so whoever brings more is happy with a smaller share.
    ask: Math.max(1, size) ** -CLIENT_BIG_ASK / fame,
    ...(rate !== undefined && { rate }),
    ...(friendOf !== undefined && { friendOf }),
  }
  return {
    ...clients,
    rngState,
    nextArrivalTick,
    nextId: clients.nextId + 1,
    offers: [...clients.offers, offer],
  }
}

/** Clients ask around first: what the best trader of the firm handles well, also one who is busy now. */
export const getTrustedMoney = ({ staff }: Pick<GameState, 'staff'>): number =>
  Math.max(
    CLIENT_MIN_TRUST,
    ...staff
      .filter((member) => canDo(member, 'trade') && getEmployer(member.accountId) === FIRM_ID)
      .map((member) => getHandledMoney(member, getClientAccountId(0))),
  )

/** Traders of the firm who could go now. Analysts and officers stay. */
export const canServe = (member: StaffMember): boolean =>
  canDo(member, 'trade') && member.accountId === FIRM_ID

export const getClientAssignment = ({ sector }: Pick<ClientOffer, 'sector'>): StaffAssignment =>
  sector === null ? { scope: 'macro' } : { scope: 'sector', sector }

/** How a job stands. */
export interface JobStanding {
  worth: number
  gain: number
  marketGain: number
}

export function getStanding(state: GameState, job: ClientJob): JobStanding {
  const account = getAccount(state, job.accountId)
  const worth = account ? getAccountWorth(state, account) : 0
  return {
    worth,
    gain: worth / job.money - 1,
    marketGain: job.marketPrice > 0 ? getBenchmarkPrice(state) / job.marketPrice - 1 : 0,
  }
}

// Terms --------------------------------------------------------------------------------------

type TermId = keyof ClientTerms

interface TermDefinition<Value> {
  describe: (value: Value) => string
  isMet: (standing: JobStanding, value: Value) => boolean
  /** The client does not wait for the end when it is broken. */
  isFinal?: true
}

const percent = (share: number) => `${Number((share * 100).toFixed(1))}%`

/** Everything a client can ask for. A new wish is one more entry and a key in `ClientTerms`. */
const TERMS: { readonly [Id in TermId]: TermDefinition<NonNullable<ClientTerms[Id]>> } = {
  minGain: {
    describe: (share) => (share > 0 ? `Gain at least ${percent(share)}` : 'Do not lose money'),
    isMet: ({ gain }, share) => gain >= share,
  },
  beatMarket: {
    describe: () => 'Beat the index fund',
    isMet: ({ gain, marketGain }) => gain > marketGain,
  },
  maxLoss: {
    describe: (share) => `Leaves at once after a loss of ${percent(share)}`,
    isMet: ({ gain }, share) => gain > -share,
    isFinal: true,
  },
}

export interface TermView {
  id: string
  text: string
  isMet: boolean
  isFinal: boolean
}

/** What a client asks for, and whether it is true now. */
export function readTerms(terms: ClientTerms, standing: JobStanding): TermView[] {
  const read = <Id extends TermId>(id: Id): TermView[] => {
    const value = terms[id]
    if (value === undefined) return []
    const { describe, isMet, isFinal } = TERMS[id]
    return [{ id, text: describe(value), isMet: isMet(standing, value), isFinal: isFinal === true }]
  }
  return (Object.keys(TERMS) as TermId[]).flatMap((id) => read(id))
}

/** What a client asks for who trusts the firm. Doing better than the index fund stays what it is. */
export const softenTerms = (terms: ClientTerms, patience: number): ClientTerms => ({
  ...terms,
  ...(terms.minGain !== undefined && { minGain: terms.minGain * (1 - patience) }),
  ...(terms.maxLoss !== undefined && { maxLoss: terms.maxLoss * (1 + patience) }),
})

/** What a client asks for now. */
export function getTerms({ typeId, ask = 1, patience = 0, promise = '' }: Pick<ClientJob, 'typeId' | 'ask' | 'patience' | 'promise'>): ClientTerms {
  const terms = CLIENT_TYPES_BY_ID.get(typeId)?.terms ?? {}
  const promised = PROMISES_BY_ID.get(promise)?.ask ?? 1
  return softenTerms({ ...terms, ...(terms.minGain !== undefined && { minGain: terms.minGain * ask * promised }) }, patience)
}

/** What the pay is multiplied by: what somebody bargained, what this client usually pays more, and what was promised. */
export const getPayRate = ({ deal = 1, rate = 1, promise = '' }: Pick<ClientJob, 'deal' | 'rate' | 'promise'>): number =>
  deal * rate * (PROMISES_BY_ID.get(promise)?.pay ?? 1)

/** A client who has lost too much does not wait. */
export const isOver = (state: GameState, job: ClientJob): boolean =>
  state.tick >= job.endsTick ||
  readTerms(getTerms(job), getStanding(state, job)).some(
    (term) => term.isFinal && !term.isMet,
  )

/**
 * The market fell, and the trader kept more of the money than an index fund would have. That is
 * worth a thank-you, but no pay. A client who left early is only angry.
 */
export const isThankful = (job: Pick<ClientJob, 'typeId' | 'ask' | 'patience' | 'promise'>, standing: JobStanding): boolean =>
  standing.marketGain < 0 &&
  standing.gain > standing.marketGain &&
  readTerms(getTerms(job), standing).every(({ isFinal, isMet }) => isMet || !isFinal)

/** What a client pays at the end. 0 if they did not get what they wanted. */
export function getPay(job: Pick<ClientJob, 'typeId' | 'money' | 'ask' | 'patience' | 'deal' | 'rate' | 'promise'>, standing: JobStanding): number {
  const type = CLIENT_TYPES_BY_ID.get(job.typeId)
  if (!type || readTerms(getTerms(job), standing).some(({ isMet }) => !isMet)) return 0
  return getPayRate(job) * job.money * (type.fee + type.gainShare * Math.max(0, standing.gain))
}
