import { CLIENT_AWAY_MOST, CLIENT_PAUSE_DAYS, TICKS_PER_DAY } from '../data/config'
import type { GameState, KnownClient } from '../types/game'
import { acceptClient } from './actions'
import { canServe, hasClients } from './clients'
import { decide } from './decision'
import { record } from './journal'
import { askAgain, findKnown, getClientMind, getPlacesForMoney, getPlannedTrader, isHere } from './regulars'
import { isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/** They compare the firm with other places for their money, and either ask again or stay away for now. */
function think(state: GameState, known: KnownClient): GameState {
  const { nature, skill } = getClientMind(state, known.id)
  const { picked, rngState } = decide(state.clients.rngState, getPlacesForMoney(state, known), skill)
  const next = { ...state, clients: { ...state.clients, rngState } }
  if (picked?.choice === 'firm') return askAgain(next, known)
  const away = known.away + 1
  if (away >= CLIENT_AWAY_MOST) {
    const others = next.clients.known.filter((other) => other !== known)
    return record({ ...next, clients: { ...next.clients, known: others } }, { kind: 'clientGone', subjectId: String(known.id), label: known.name })
  }
  const later: KnownClient = {
    ...known,
    away,
    elsewhere: picked?.choice ?? 'bank',
    memory: known.memory / 2,
    nextTick: state.tick + Math.round(CLIENT_PAUSE_DAYS * (nature?.pause ?? 1)) * TICKS_PER_DAY,
  }
  return { ...next, clients: { ...next.clients, known: next.clients.known.map((other) => (other === known ? later : other)) } }
}

/** Sends everyone who has a client of their own, the largest first. Whoever is busy or rests goes later. */
function sendPlanned(state: GameState): GameState {
  let next = state
  for (const offer of [...state.clients.offers].sort((a, b) => b.money - a.money)) {
    const known = findKnown(next, offer.knownId)
    const trader = known && getPlannedTrader(next, known)
    if (!known || !trader || !canServe(trader) || !isWorking(trader)) continue
    const sent = acceptClient(next, offer.id, trader.id, known.plan.promise)
    if (sent.ok) next = sent.state
  }
  return next
}

/** Once per market day, for every client who has been here before. */
export function runRegulars(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || !hasClients(state) || !isFeatureOn('clients')) return state
  let next = state
  for (const { id } of state.clients.known) {
    const known = findKnown(next, id)
    if (known && known.nextTick <= state.tick && !isHere(next, known)) next = think(next, known)
  }
  return next.clients.offers.length > 0 ? sendPlanned(next) : next
}
