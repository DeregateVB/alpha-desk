import type { CompanyId } from './company'
import type { AssetId } from './market'

/** What a dealmaker works on: talks with sellers, and what the firm bought from them. */

/** `block` = many shares of a stock at once. `early` = a part of a company that has no stock yet. */
export type DealKind = 'block' | 'early'

/** Somebody who wants to sell. The dealmaker talks to them until `endsTick`, and then buys or not. */
export interface DealTalk {
  id: number
  kind: DealKind
  /** The stock, or the company without one. They have the same kind of id. */
  subjectId: AssetId | CompanyId
  name: string
  /** Why they sell: an id of `SELLERS`. */
  sellerId: string
  /** How far below the usual price they would sell now. 0.05 = 5%. */
  discount: number
  /** What the dealmaker got out of them so far. It counts on top. */
  haggled: number
  foundTick: number
  endsTick: number
}

/** Something that the firm bought. The shares or the stake lie where they always do. */
export interface DealHeld {
  id: number
  kind: DealKind
  subjectId: AssetId | CompanyId
  name: string
  sellerId: string
  staffId: string
  /** Below the price of that moment. */
  discount: number
  paid: number
  boughtTick: number
  /** The dealmaker has promised to keep it until then. */
  untilTick: number
  /** The company of an early deal got its stock, so it is shares now and no stake. */
  isListed?: true
  /** Whether somebody with a lucky coin gets out in time if it goes wrong. */
  isLucky?: true
}

export interface DealResult {
  tick: number
  name: string
  kind: DealKind
  paid: number
  profit: number
}

export interface DealsState {
  rngState: number
  nextId: number
  talks: DealTalk[]
  held: DealHeld[]
  /** The newest first. */
  results: DealResult[]
  /** Everything since the start of the game. */
  done: number
  earned: number
}
