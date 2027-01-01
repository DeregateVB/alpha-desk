/**
 * How far the game reaches. Only the first era is played. The others are placeholders, so that a
 * later batch can open one without touching what reads this list. Append only.
 */
export type HorizonEraId = 'earth_core' | 'global_syndicate' | 'post_earth_reserve'

export interface HorizonEra {
  id: HorizonEraId
  name: string
  text: string
  /** Whether the game has anything for it yet. A closed one is never reached. */
  isOpen: boolean
  /** Reputation of the firm that it takes. */
  reputation: number
  /** Added to the place in line for new stocks, from 0 to 1. */
  queueBonus: number
}

export const HORIZON_ERAS: readonly HorizonEra[] = [
  { id: 'earth_core', name: 'Earth', text: 'One stock market for the whole planet.', isOpen: true, reputation: 0, queueBonus: 0 },
  { id: 'global_syndicate', name: 'Global syndicate', text: 'Not built yet.', isOpen: false, reputation: 150, queueBonus: 0.1 },
  { id: 'post_earth_reserve', name: 'Beyond Earth', text: 'Not built yet.', isOpen: false, reputation: 400, queueBonus: 0.2 },
]
