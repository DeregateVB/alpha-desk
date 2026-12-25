import { PROMISES_BY_ID } from '../../data/regulars'
import type { ClientPlan, GameState } from '../../types/game'
import { FIRM_ID, getEmployer } from '../accounts'
import { findKnown } from '../regulars'
import { canDo } from '../staffTasks'
import { isFeatureOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, OFF, ok } from './shared'

/** Clients who come back: who goes to them, what they are promised, and whether that happens by itself. */

const GONE = 'This client no longer knows your firm.'

/** Changes what happens when this client is back. A job that is running goes on as it is. */
export function setClientPlan(state: GameState, knownId: number, change: Partial<ClientPlan>): ActionResult {
  if (!isFeatureOn('regulars')) return fail(OFF)
  const known = findKnown(state, knownId)
  if (!known) return fail(GONE)
  const plan = { ...known.plan, ...change }
  if (!PROMISES_BY_ID.has(plan.promise)) return fail('Nobody can promise that.')
  if (change.staffId != null) {
    const member = state.staff.find(({ id }) => id === change.staffId)
    if (!member || !canDo(member, 'trade') || getEmployer(member.accountId) !== FIRM_ID) return fail('Send one of the traders of your firm.')
  }
  return ok({
    ...state,
    clients: { ...state.clients, known: state.clients.known.map((other) => (other === known ? { ...known, plan } : other)) },
  })
}

/** Makes room for somebody else. A running job goes on to its end, and an offer is gone. */
export function partWithClient(state: GameState, knownId: number): ActionResult {
  const known = findKnown(state, knownId)
  if (!known) return fail(GONE)
  const { clients } = state
  return ok({
    ...state,
    clients: {
      ...clients,
      known: clients.known.filter((other) => other !== known),
      offers: clients.offers.filter((offer) => offer.knownId !== knownId),
    },
  })
}
