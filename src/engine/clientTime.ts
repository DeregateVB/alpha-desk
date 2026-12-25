import {
  CLIENT_ARRIVAL_DAYS,
  CLIENT_DEAL,
  CLIENT_MEET_SPEED,
  CLIENT_OFFERS,
  CLIENT_PATIENCE,
  CLIENT_RARITY,
  CLIENT_SIZE_PULL,
  CLIENT_SMALL_RATE,
  GUEST_GROWTH,
  GUEST_MOST,
  TICKS_PER_DAY,
} from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { CLIENT_ATTENTION } from '../data/skillCurves'
import type { ClientJob, ClientOffer, GameState, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { getStrangers, getTrustedMoney, leavesAt, type ClientSearch } from './clients'
import { readCurve } from './curve'
import type { Parts } from './helping'
import { OFFICE_ACCOUNTS } from './office'
import { getNature, getPersonModifiers } from './person'
import { findPostHolder, getEffectiveness } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * What a client manager does. They have a few parts of time, more with their level. A part
 * goes to meeting new people, so that clients come sooner, or to a client who has a trader
 * of yours already, and who then asks for less (`clientTimeStage.ts` decides). They also
 * bargain about the pay, and send traders whom the player has ticked.
 */

/** Stands for meeting new people among those who get time. */
export const MEETING = 'meeting'

export const getClientManager = (state: Pick<GameState, 'staff'>): StaffMember | undefined =>
  isFeatureOn('clientManagers') ? findPostHolder(state, 'findClients', OFFICE_ACCOUNTS) : undefined

/** Into how many parts they divide their time. */
export const getClientAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(CLIENT_ATTENTION, level))

/** Undefined as long as nobody has made a plan. Clients are in it by their account. */
export const getClientParts = ({ attention }: Pick<GameState, 'attention'>, manager: StaffMember): Parts | undefined =>
  isFeatureOn('clientManagers') && Object.hasOwn(attention.people, manager.id) ? attention.people[manager.id]?.parts : undefined

/** How much sooner clients come with so many parts of their time for new people. */
export const getMeetSpeed = (manager: StaffMember, units: number): number =>
  1 + CLIENT_MEET_SPEED * getEffectiveness(manager) * getPersonModifiers(manager).meetMult * units

/** How large the clients are whom they look for, next to those who come alone. The larger, the rarer. */
export const getClientSize = (manager: StaffMember): number => CLIENT_SIZE_PULL ** (getNature(manager).bigClients ?? 0)

/** How clients find the firm now. */
export function getClientSearch(state: GameState): ClientSearch {
  const manager = getClientManager(state)
  if (!manager) return { arrivalDays: CLIENT_ARRIVAL_DAYS, size: 1 }
  const size = getClientSize(manager)
  const units = getClientParts(state, manager)?.[MEETING]?.units ?? 0
  return { arrivalDays: (CLIENT_ARRIVAL_DAYS * size ** CLIENT_RARITY) / getMeetSpeed(manager, units), size, rate: Math.min(1, size) ** -CLIENT_SMALL_RATE }
}

/** By how much a client asks for less with so many parts of their time. 0.2 = 20% less. */
export const getPatience = (manager: StaffMember, units: number): number =>
  Math.min(0.9, CLIENT_PATIENCE * getEffectiveness(manager) * getPersonModifiers(manager).patienceMult * (units / (units + 1)))

/** What clients pay is multiplied by this when they bargain. */
export const getDeal = (manager: StaffMember): number =>
  1 + CLIENT_DEAL * getEffectiveness(manager) * getPersonModifiers(manager).dealMult

/** What a happy client does for the firm when the manager has the right things. */
export function thankManager(state: GameState, job: ClientJob): GameState {
  const manager = getClientManager(state)
  if (!manager) return state
  let { clients } = state
  // The friend is here before the ink is dry.
  if (hasAbility(manager, 'businessCards')) clients = { ...clients, nextArrivalTick: state.tick + TICKS_PER_DAY }
  const type = CLIENT_TYPES_BY_ID.get(job.typeId)
  // Whoever remembers the firm gets the same from `regulars.ts`.
  if (type && !isFeatureOn('regulars') && hasAbility(manager, 'guestBook') && getStrangers(clients).length < CLIENT_OFFERS) {
    // Trusts the firm with more each time, up to what it can make something of.
    const most = Math.max(job.money, getTrustedMoney(state) * type.size * GUEST_MOST)
    const offer: ClientOffer = {
      id: clients.nextId,
      typeId: job.typeId,
      name: job.name,
      money: Math.round(Math.min(most, job.money * GUEST_GROWTH) / 100) * 100,
      sector: job.sector,
      ask: job.ask ?? 1,
      leavesTick: leavesAt(state.tick),
    }
    clients = { ...clients, nextId: clients.nextId + 1, offers: [...clients.offers, offer] }
  }
  return { ...state, clients }
}
