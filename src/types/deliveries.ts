import type { GoodId } from './company'

/** Raw materials of later at a price of today. See `engine/deliveries.ts`. */
export interface DeliveryContract {
  id: number
  goodId: GoodId
  /** 1 takes the goods, and wins when the price rises. -1 hands them over, and wins when it falls. */
  side: 1 | -1
  /** Who agreed on it. They may have left since. */
  traderId: string
  traderName: string
  why: string
  /** The price on the day it was agreed, and the one that was agreed for later. 1 is usual. */
  startPrice: number
  price: number
  /** Dollars of goods that it is about. */
  amount: number
  /** What the firm paid in. It cannot lose more, and not win more either. */
  deposit: number
  openedTick: number
  endsTick: number
}

export interface DeliveryResult {
  tick: number
  goodId: GoodId
  side: 1 | -1
  traderId: string
  traderName: string
  deposit: number
  gain: number
}

export interface DeliveriesState {
  rngState: number
  nextTick: number
  nextId: number
  /** The share of the money of the trading firm that may be in deposits. 0 switches it off. */
  share: number
  contracts: DeliveryContract[]
  /** Newest first. */
  results: DeliveryResult[]
}
