import { DELIVERY_SHARES } from '../../data/deliveries'
import type { GameState } from '../../types/game'
import type { ActionResult } from './shared'
import { fail, ok } from './shared'

/** How much of the money of the trading firm may be in deposits for raw materials. Contracts that run go on. */
export function setDeliveryShare(state: GameState, share: number): ActionResult {
  if (!state.deliveries || !DELIVERY_SHARES.some((known) => known === share)) return fail('Pick one of the shares.')
  return ok({ ...state, deliveries: { ...state.deliveries, share } })
}
