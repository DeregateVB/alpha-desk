import type { GameState, HelpEffect, StaffMember, TradeThought } from '../../types/game'
import { closeContract, openContract } from './optionOrders'
import { getOrderAmount, placeOrder } from './orders'
import type { OrderPlan } from './trader'

/** Carries out any plan of a trader. A new kind of order is one more case here. */
export function carryOut(state: GameState, trader: StaffMember, { order, reason }: OrderPlan, help: HelpEffect | null = null, thought?: TradeThought): GameState {
  switch (order.kind) {
    case 'open':
      return openContract(state, trader, order, reason, thought)
    case 'close':
      return closeContract(state, order.contract, getOrderAmount(state, order), reason, thought)
    default:
      return placeOrder(state, trader, { order, reason }, help, thought)
  }
}
