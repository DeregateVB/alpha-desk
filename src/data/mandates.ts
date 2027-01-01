/**
 * Charters that the player can give the desk, and first place in line for new stocks. Append or
 * delete a charter at any time. `engine/mandates.ts` reads them.
 */

export type MandateLean = 'income' | 'calm' | 'midSize' | 'squeeze'

export interface MandateDefinition {
  id: string
  name: string
  text: string
  /** The highest level of a trader of the firm that it takes. */
  level: number
  reputation: number
  lean: MandateLean
  /** How much better or worse a stock looks by it, at most. Like every doubt, about the yearly return. */
  weight: number
  /** Added to the place in line for new stocks while this charter is on, from 0 to 1. None has one yet. */
  allocationPriority?: number
}

export const MANDATES: readonly MandateDefinition[] = [
  { id: 'income-carry', name: 'Income carry', text: 'Traders lean to stocks that pay well.', level: 15, reputation: 3, lean: 'income', weight: 0.012 },
  { id: 'low-drawdown', name: 'Low drawdown defence', text: 'Traders lean to calm stocks and doubt wild ones.', level: 30, reputation: 8, lean: 'calm', weight: 0.02 },
  { id: 'mid-rotation', name: 'Mid-size rotation', text: 'Traders lean to companies of middle size.', level: 50, reputation: 15, lean: 'midSize', weight: 0.012 },
  { id: 'squeeze-watch', name: 'Squeeze watch', text: 'Traders stay away from stocks that are being squeezed.', level: 100, reputation: 40, lean: 'squeeze', weight: 0.06 },
]

/** How many are on offer at once. The offer changes with time. */
export const MANDATES_OFFERED = 3

/** A stock that went public lately: who gets it first. The share grows with reputation and level. */
export const ALLOCATION = {
  /** Reputation and trader level that make the firm first in line. */
  reputation: 90,
  level: 200,
  /** How much better a new stock looks to a firm that is first in line. */
  weight: 0.02,
} as const

/** Names for the place in line, lowest first. `from` is the least place, from 0 to 1. */
export const PRIMARY_QUEUE_TIERS = [
  { id: 'back', name: 'Back of the line', from: 0 },
  { id: 'listed', name: 'On the list', from: 0.2 },
  { id: 'preferred', name: 'Preferred', from: 0.5 },
  { id: 'first', name: 'First call', from: 0.85 },
] as const

export type PrimaryQueueTier = (typeof PRIMARY_QUEUE_TIERS)[number]
