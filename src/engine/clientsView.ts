import { TICKS_PER_DAY } from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import type { ClientJob, ClientOffer, GameState, StaffMember } from '../types/game'
import { FIRM_ID, getClientAccountId } from './accounts'
import {
  canServe,
  getClientAssignment,
  getPay,
  getStanding,
  hasClients,
  readTerms,
  type JobStanding,
  type TermView,
} from './clients'
import { getTraderBudget, getTraderStyle } from './desk'
import { getPositions } from './positions'
import { isWorking } from './staffMember'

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
}

interface ClientWish {
  id: number
  name: string
  kind: string
  money: number
  /** Null: anything may be bought. */
  sector: string | null
  terms: TermView[]
  fee: number
  gainShare: number
}

export interface ClientOfferView extends ClientWish {
  description: string
  days: number
  leavesInDays: number
  /** Everyone who could go. */
  traders: ClientTraderView[]
}

export interface ClientJobView extends ClientWish, JobStanding {
  traderName: string
  daysLeft: number
  /** What the client would pay if it ended now. */
  pay: number
}

export interface ClientsView {
  offers: ClientOfferView[]
  jobs: ClientJobView[]
  results: { key: string; daysAgo: number; name: string; staffName: string; money: number; gain: number; pay: number }[]
  served: number
  disappointed: number
  earned: number
  nextInDays: number
  hasTrader: boolean
}

const START: JobStanding = { worth: 0, gain: 0, marketGain: 0 }

function getWish(source: ClientOffer | ClientJob, standing: JobStanding): ClientWish | null {
  const type = CLIENT_TYPES_BY_ID.get(source.typeId)
  if (!type) return null
  const { id, name, money, sector } = source
  const { name: kind, terms, fee, gainShare } = type
  return { id, name, kind, money, sector, terms: readTerms(terms, standing), fee, gainShare }
}

function getTraderView(state: GameState, member: StaffMember, offer: ClientOffer): ClientTraderView {
  const onJob: StaffMember = {
    ...member,
    accountId: getClientAccountId(offer.id),
    assignment: getClientAssignment(offer),
  }
  return {
    id: member.id,
    name: member.name,
    style: getTraderStyle(onJob).name,
    handles: Math.min(1, getTraderBudget(state, onJob).bookLimit / offer.money),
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
  return {
    offers: clients.offers.flatMap((offer): ClientOfferView[] => {
      const type = CLIENT_TYPES_BY_ID.get(offer.typeId)
      const wish = getWish(offer, START)
      if (!type || !wish) return []
      return [
        {
          ...wish,
          description: type.description,
          days: type.days,
          leavesInDays: daysUntil(offer.leavesTick),
          traders: traders.map((member) => getTraderView(state, member, offer)),
        },
      ]
    }),
    jobs: clients.jobs.flatMap((job): ClientJobView[] => {
      const standing = getStanding(state, job)
      const wish = getWish(job, standing)
      if (!wish) return []
      return [
        {
          ...wish,
          ...standing,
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
    hasTrader: state.staff.some(({ role, accountId }) => role === 'trader' && accountId === FIRM_ID),
  }
}
