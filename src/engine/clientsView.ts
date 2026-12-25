import { TICKS_PER_DAY } from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { CLIENT_PROMISES, USUAL_PROMISE } from '../data/regulars'
import type { ClientJob, ClientOffer, GameState, StaffMember } from '../types/game'
import { getClientAccountId } from './accounts'
import {
  canServe,
  getClientAssignment,
  getPay,
  getPayRate,
  getStanding,
  hasClients,
  getTerms,
  readTerms,
  type JobStanding,
  type TermView,
} from './clients'
import { getForecast } from './clientForecast'
import { getClientManager, getDeal } from './clientTime'
import { getServersView, type ServersView } from './clientTimeView'
import { getTraderBudget, getTraderStyle } from './desk'
import { getPositions } from './positions'
import { findKnown, getPlannedTrader } from './regulars'
import { getCircleView, type CircleView } from './regularsView'
import { isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/** Derived values for the clients of the firm. Only reads. */

export interface ClientTraderView {
  id: string
  name: string
  /** How they trade with this client's wishes, such as "Careful pro". */
  style: string
  /** Part of the money that they can handle at all. */
  handles: number
  isWorking: boolean
  /** Trades for the firm that would wait. */
  waiting: number
  /** What the client's money should gain with them. Most results are in between. */
  low: number
  high: number
}

interface ClientWish {
  id: number
  name: string
  kind: string
  money: number
  /** Null: anything may be bought. */
  sector: string | null
  terms: TermView[]
  /** What they pay next to what is usual for the kind, with everything that counts. */
  deal: number
  fee: number
  gainShare: number
}

/** What the client would want and pay if the firm promised this. */
export interface PromiseView extends Pick<ClientWish, 'terms' | 'deal' | 'fee' | 'gainShare'> {
  id: string
  name: string
  description: string
}

export interface ClientOfferView extends ClientWish {
  knownId: number | null
  friendOf: string | null
  /** Who will go by themselves, once they are free. */
  planned: string | null
  promises: PromiseView[]
  description: string
  days: number
  leavesInDays: number
  /** Everyone who could go. */
  traders: ClientTraderView[]
}

export interface ClientJobView extends ClientWish, JobStanding {
  knownId: number | null
  /** What was promised, if it is not the usual. */
  promise: string | null
  traderName: string
  daysLeft: number
  /** What the client would pay if it ended now. */
  pay: number
}

export interface ClientsView {
  offers: ClientOfferView[]
  jobs: ClientJobView[]
  results: { key: string; daysAgo: number; name: string; staffName: string; money: number; gain: number; pay: number; isThanked?: true }[]
  served: number
  disappointed: number
  earned: number
  nextInDays: number
  hasTrader: boolean
  /** Clients who come back. Null while that is switched off. */
  circle: CircleView | null
  /** Who may be sent without the player. Null without a client manager. */
  servers: ServersView | null
}

const START: JobStanding = { worth: 0, gain: 0, marketGain: 0 }

function getWish(source: ClientOffer | ClientJob, standing: JobStanding, deal = 1): ClientWish | null {
  const type = CLIENT_TYPES_BY_ID.get(source.typeId)
  if (!type) return null
  const { id, name, money, sector } = source
  const { name: kind, fee, gainShare } = type
  return { id, name, kind, money, sector, terms: readTerms(getTerms(source), standing), deal, fee, gainShare }
}

/** Every promise that the player can make to this client. */
export function getPromiseViews(state: GameState, offer: ClientOffer): PromiseView[] {
  const manager = getClientManager(state)
  const deal = manager ? getDeal(manager) : 1
  return CLIENT_PROMISES.filter(({ id }) => id === USUAL_PROMISE || isFeatureOn('regulars')).flatMap(({ id, name, description }) => {
    const promised = { ...offer, promise: id }
    const wish = getWish(promised, START, getPayRate({ ...promised, deal }))
    return wish ? [{ id, name, description, terms: wish.terms, deal: wish.deal, fee: wish.fee, gainShare: wish.gainShare }] : []
  })
}

export function getTraderView(state: GameState, member: StaffMember, offer: ClientOffer): ClientTraderView {
  const onJob: StaffMember = {
    ...member,
    accountId: getClientAccountId(offer.id),
    assignment: getClientAssignment(offer),
  }
  const { expected, spread } = getForecast(offer, member, CLIENT_TYPES_BY_ID.get(offer.typeId)?.days ?? 0)
  return {
    id: member.id,
    name: member.name,
    low: expected - spread,
    high: expected + spread,
    style: getTraderStyle(onJob).name,
    handles: Math.min(1, getTraderBudget(state, onJob).handles / offer.money),
    isWorking: isWorking(member),
    waiting: getPositions(state, member).length,
  }
}

/** Null while no clients come to the firm yet. */
export function getClientsView(state: GameState): ClientsView | null {
  if (!hasClients(state)) return null
  const { clients, tick } = state
  const daysUntil = (at: number) => Math.max(0, Math.ceil((at - tick) / TICKS_PER_DAY))
  const traders = state.staff.filter(canServe)
  const manager = getClientManager(state)
  return {
    offers: clients.offers.flatMap((offer): ClientOfferView[] => {
      const type = CLIENT_TYPES_BY_ID.get(offer.typeId)
      const wish = getWish(offer, START, getPayRate({ ...offer, deal: manager && getDeal(manager) }))
      if (!type || !wish) return []
      const known = findKnown(state, offer.knownId)
      return [
        {
          ...wish,
          description: type.description,
          knownId: offer.knownId ?? null,
          friendOf: offer.friendOf ?? null,
          planned: (known && getPlannedTrader(state, known)?.name) ?? null,
          promises: getPromiseViews(state, offer),
          days: type.days,
          leavesInDays: daysUntil(offer.leavesTick),
          traders: traders.map((member) => getTraderView(state, member, offer)),
        },
      ]
    }),
    jobs: clients.jobs.flatMap((job): ClientJobView[] => {
      const standing = getStanding(state, job)
      const wish = getWish(job, standing, getPayRate(job))
      if (!wish) return []
      return [
        {
          ...wish,
          ...standing,
          knownId: job.knownId ?? null,
          promise: CLIENT_PROMISES.find(({ id }) => id === job.promise)?.name ?? null,
          traderName: state.staff.find(({ id }) => id === job.staffId)?.name ?? '',
          daysLeft: daysUntil(job.endsTick),
          pay: getPay(job, standing),
        },
      ]
    }),
    results: clients.results.map(({ tick: at, ...result }, i) => ({
      ...result,
      key: `${at}-${i}`,
      daysAgo: Math.floor((tick - at) / TICKS_PER_DAY),
    })),
    served: clients.served,
    disappointed: clients.disappointed,
    earned: clients.earned,
    nextInDays: daysUntil(clients.nextArrivalTick),
    hasTrader: state.staff.some(canServe),
    circle: isFeatureOn('regulars') ? getCircleView(state) : null,
    servers: getServersView(state),
  }
}
