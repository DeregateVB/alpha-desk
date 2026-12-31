import type { AccountId, AssetId } from '../../types/game'
import { getPulls, type Leanings, type Option } from '../decision'
import type { OrderPlan } from './trader'

/**
 * Why a trader did something or nothing, as short codes. The desk notes them where it decides, so
 * they are never worked out a second time. Only tools listen (`npm run balance -- --audit`): without
 * a listener nothing is noted, nothing is saved, and nothing in the game may ever read them.
 */

/** What one look at the desk came to. */
export type PassCode =
  /** On a break or burned out, so nobody asked them. */
  | 'resting'
  /** Still studying something. */
  | 'studying'
  /** Found nothing worth a closer look. */
  | 'nothing'
  /** Picked something to study. */
  | 'look'
  /** Traded. */
  | 'traded'
  /** Studied it, and what they could have done is gone: no money, no shares, or a colleague was faster. */
  | 'gone'
  /** Studied it, and it is not worth it after all. */
  | 'dropped'
  /** The risk officer said no. */
  | 'refused'

/** Why one thing they could have done was left out, or that it was not. */
export type SkipCode =
  /** They do want it. Whether they notice it and like it best is up to `decide`. */
  | 'wanted'
  /** Wages are unpaid, or investors wait for their money. */
  | 'owes'
  /** They have invested all that they handle or may. */
  | 'budgetFull'
  /** There is room in the budget, but no cash that may be invested. */
  | 'noCash'
  /** They hold it already. */
  | 'owned'
  /** Nobody may buy it for a while. */
  | 'stopped'
  /** What they would put into it is below the smallest order. */
  | 'tooSmall'
  /** The risk officer allows no more of it. */
  | 'riskLimit'
  /** Not a single share within reach. */
  | 'noShares'
  /** Buying: they expect no more than from idle money. Selling: they expect too much to let it go. */
  | 'opinion'
  /** Second thoughts after a trade of the opposite kind. */
  | 'doubt'
  /** Rivals of the company look better. */
  | 'peers'
  /** Trading firms hold too much of it already. */
  | 'crowded'
  /** Fees and the price of a large order eat it up. */
  | 'costs'
  /** Worth it to them, but it goes against their character or what they are drawn to. */
  | 'leaning'
  /** Worth it to them, but they did not notice it. */
  | 'overlooked'

/** What made a purchase smaller than they wished. */
export type CutCode = 'money' | 'risk' | 'supply'

export interface SkipNote {
  side: 'buy' | 'sell'
  /** Null if it was the same for everything. */
  assetId: AssetId | null
  code: SkipCode
  cut?: CutCode
}

export interface PassNote {
  tick: number
  traderId: string
  accountId: AccountId
  code: PassCode
  subject: { assetId: AssetId; action: 'buy' | 'sell' } | null
  /** Money of the order, if there was one. */
  amount: number
  /** What they might have invested in all at that moment. 0 if nobody had to work it out. */
  limit: number
  skips: readonly SkipNote[]
}

type PassListener = (note: PassNote) => void

let listener: PassListener | null = null

/** Only for tools. Null stops it. */
export const listenToPasses = (next: PassListener | null): void => void (listener = next)

export const isHeard = (): boolean => listener !== null

export const notePass = (note: PassNote): void => listener?.(note)

/** What speaks against an order, from what it is worth to them: without doubt and costs, without costs, and with all. */
export function getSkipCode(worth: number, doubted: number, estimate: number): SkipCode {
  if (worth <= 0) return 'opinion'
  if (doubted <= 0) return 'doubt'
  return estimate <= 0 ? 'costs' : 'wanted'
}

/** After a pass that came to nothing: why even what they wanted was left. Changes the notes, never the choice. */
export function explainLeft(skips: SkipNote[], options: readonly Option<OrderPlan>[], leanings: Leanings): void {
  for (const { choice, belief, leans = {}, scale } of options) {
    const { order } = choice
    if (order.kind === 'open' || order.kind === 'close') continue
    const assetId = order.kind === 'buy' ? order.def.id : order.position.assetId
    const i = skips.findIndex((skip) => skip.code === 'wanted' && skip.side === order.kind && skip.assetId === assetId)
    const skip = skips[i]
    if (!skip || !belief) continue
    const pull = getPulls(leans, leanings, scale).reduce((sum, [, amount]) => sum + amount, 0)
    skips[i] = { ...skip, code: belief.estimate + pull <= 0 ? 'leaning' : 'overlooked' }
  }
}
