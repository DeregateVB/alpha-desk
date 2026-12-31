import type { GameModifiers } from '../types/game'

/**
 * What the firm looks at when it buys gear by itself. Everything here is only a taste: it says
 * what comes first and never forbids anything. Append or delete entries at any time.
 */

export interface GearWish {
  id: string
  name: string
  /** What counts `GEAR_WISH_WEIGHT` times as much. */
  likes: readonly (keyof GameModifiers)[]
}

/** The first one is the usual one. */
export const GEAR_WISHES: readonly GearWish[] = [
  { id: 'value', name: 'The most for the money', likes: [] },
  { id: 'rest', name: 'Rest and good mood', likes: ['burnoutRateMult', 'moraleOffset'] },
  { id: 'learning', name: 'Learning faster', likes: ['traderXpMult', 'analystXpMult'] },
  { id: 'trading', name: 'Cheaper and larger trades', likes: ['slippageMult', 'clumsyMult', 'feeMult', 'bookLimitMult'] },
]

/** Parts of the free cash that one purchase may cost. */
export const GEAR_BUDGETS: readonly number[] = [0.1, 0.25, 0.5]

/** Whether more of it is good (1) or bad (-1). What is missing here does not count. */
export const GEAR_EFFECT_SIGNS: Readonly<Partial<Record<keyof GameModifiers, 1 | -1>>> = {
  burnoutRateMult: -1,
  moraleOffset: 1,
  traderXpMult: 1,
  analystXpMult: 1,
  slippageMult: -1,
  clumsyMult: -1,
  feeMult: -1,
  bookLimitMult: 1,
  automationTickSpeedMult: 1,
  dividendYieldMult: 1,
}
