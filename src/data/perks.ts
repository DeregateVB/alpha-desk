import type { Perk } from '../types/game'
import { PERSONAL_ITEMS } from './items'
import { SKILL_STEPS } from './skillTrees'

/**
 * Everything a person can have. Skill tree steps are written in `skillTrees.ts`,
 * and personal items in `items.ts`. Append traits here. A perk that is deleted
 * disappears from saves.
 *
 * Example of a trait with a good and a bad side:
 *
 *   {
 *     id: 'night-owl',
 *     kind: 'trait',
 *     name: 'Night owl',
 *     description: 'Gets more done, but tires faster.',
 *     modifiers: { outputMult: 1.1, burnoutRateMult: 1.2 },
 *   }
 */
export const PERKS: readonly Perk[] = [...SKILL_STEPS, ...PERSONAL_ITEMS]

export const PERKS_BY_ID: ReadonlyMap<string, Perk> = new Map(
  PERKS.map((perk) => [perk.id, perk]),
)
