import type { AccountId } from './account'

/** One moment of a curve: the tick, what the shares were worth, and what they had earned until then. */
export type DepotPoint = readonly [tick: number, worth: number, gain: number]

export interface DepotRecord {
  /** What sales and dividends brought since the notes began, all costs taken off. */
  earned: number
  /** Totals of the account that are counted in `earned` already. */
  counted: { realized: number; dividends: number }
  /** By the id of a range in `src/data/depot.ts`, oldest first. */
  curves: Readonly<Record<string, readonly DepotPoint[]>>
}

/** Belongs to `depot.ts`. It only remembers, and nothing in the game follows from it. */
export type DepotState = Readonly<Record<AccountId, DepotRecord>>
