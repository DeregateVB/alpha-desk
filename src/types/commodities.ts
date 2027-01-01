import type { GoodId } from './company'

/** The side market of raw materials. Its prices are the prices of goods; this keeps only what moves them. */

export interface CommodityShock {
  goodId: GoodId
  /** What happened, in plain words. */
  title: string
  /** Log push on the price while it lasts. */
  push: number
  endsTick: number
}

export interface CommodityState {
  /** Its own luck, so that shocks never change the luck of the stocks. */
  rngState: number
  shocks: CommodityShock[]
}
