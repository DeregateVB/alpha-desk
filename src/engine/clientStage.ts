import { CLIENT_OFFERS, TICKS_PER_DAY } from '../data/config'
import type { GameState } from '../types/game'
import { endClientJob } from './actions'
import { getClientSearch } from './clientTime'
import { addOffer, hasClients, isOver } from './clients'

/** Once per market day: jobs that are over end, and clients come and go. */
export function runClients(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !hasClients(state)) return state
  let next = state
  for (const job of state.clients.jobs) {
    if (!isOver(next, job)) continue
    const ended = endClientJob(next, job.id)
    if (ended.ok) next = ended.state
  }
  const offers = next.clients.offers.filter(({ leavesTick }) => leavesTick > next.tick)
  if (offers.length < next.clients.offers.length) {
    next = { ...next, clients: { ...next.clients, offers } }
  }
  if (offers.length < CLIENT_OFFERS && next.tick >= next.clients.nextArrivalTick) {
    next = { ...next, clients: addOffer(next, getClientSearch(next)) }
  }
  return next
}
