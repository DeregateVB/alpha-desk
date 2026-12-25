import { CLIENT_OFFERS, CLIENT_PAUSE_DAYS, TICKS_PER_DAY } from '../data/config'
import type { GameState } from '../types/game'
import { endClientJob } from './actions'
import { getClientSearch } from './clientTime'
import { addOffer, getStrangers, hasClients, isOver } from './clients'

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
    // Whoever was here before and got no answer thinks about it again, and is not angry.
    const gone = new Set(next.clients.offers.filter((offer) => !offers.includes(offer)).map(({ knownId }) => knownId))
    const nextTick = next.tick + CLIENT_PAUSE_DAYS * TICKS_PER_DAY
    const known = next.clients.known.map((client) => (gone.has(client.id) ? { ...client, nextTick } : client))
    next = { ...next, clients: { ...next.clients, offers, known } }
  }
  if (getStrangers(next.clients).length < CLIENT_OFFERS && next.tick >= next.clients.nextArrivalTick) {
    next = { ...next, clients: addOffer(next, getClientSearch(next)) }
  }
  return next
}
