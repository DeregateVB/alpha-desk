import type { StaffSkill } from '../types/game'

/**
 * What an Intern can grow into, and what it takes. `engine/promotions.ts` reads this list, so a new
 * way is one entry here. Nothing of it is saved: a promotion only changes the type of a person.
 */
export interface PromotionDefinition {
  /** The type they become, from `data/traders.ts`. */
  to: string
  level: number
  skill: StaffSkill
  /** Points of that skill. An intern grows to about 60. */
  min: number
  /** Trades of their own that ended with a gain. */
  goodTrades?: number
}

/** The type that can be promoted. */
export const PROMOTABLE_ARCHETYPE = 'intern'
/** What the wage is multiplied by on a promotion. */
export const PROMOTION_RAISE = 1.25

export const PROMOTIONS: readonly PromotionDefinition[] = [
  { to: 'day-trader', level: 5, skill: 'execution', min: 30 },
  { to: 'macro-trader', level: 8, skill: 'macroSense', min: 40 },
  { to: 'dividend-trader', level: 8, skill: 'riskControl', min: 40 },
  { to: 'quant-trader', level: 12, skill: 'quant', min: 45 },
  { to: 'sector-specialist', level: 12, skill: 'execution', min: 40, goodTrades: 10 },
  { to: 'options-trader', level: 15, skill: 'quant', min: 50, goodTrades: 25 },
]
