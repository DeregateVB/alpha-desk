import { DELIVERY_MARGIN } from '../data/deliveries'
import type { AccountId, DeliveryContract, GameState } from '../types/game'
import { FIRM_ID } from './accounts'
import { getGoodPrice } from './goods'

/** What delivery contracts are worth. On its own, because everything that counts money reads it. */

const limit = (gain: number, deposit: number): number => Math.max(-deposit, Math.min(deposit, gain))

/** What a contract wins when the goods cost `price`, compared with the price that was agreed. */
export const getDealGain = ({ side, amount, deposit }: Pick<DeliveryContract, 'side' | 'amount' | 'deposit'>, price: number, agreed: number): number =>
  limit(side * amount * (price / agreed - 1) - amount * DELIVERY_MARGIN, deposit)

/** What it would bring now. The agreed price is for the last day, so until then only a part of the way to it counts. */
export function getDeliveryGain(state: Pick<GameState, 'goods' | 'tick'>, contract: DeliveryContract): number {
  const { startPrice, price, openedTick, endsTick, goodId } = contract
  const passed = Math.min(1, Math.max(0, (state.tick - openedTick) / Math.max(1, endsTick - openedTick)))
  return getDealGain(contract, getGoodPrice(state, goodId), startPrice * (price / startPrice) ** passed)
}

/** Deposits with what the contracts have won or lost so far. Only the trading firm has any. */
export const getDeliveriesWorth = (state: Pick<GameState, 'deliveries' | 'goods' | 'tick'>, accountId: AccountId): number =>
  accountId === FIRM_ID ? (state.deliveries?.contracts ?? []).reduce((sum, contract) => sum + contract.deposit + getDeliveryGain(state, contract), 0) : 0
