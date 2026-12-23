import type { Perk } from '../types/game'
import { PERSONAL_ITEMS } from './items'
import { SKILL_STEPS } from './skillTrees'
import { TRAITS } from './traits'

/**
 * Everything a person can have. Skill tree steps are written in `skillTrees.ts`,
 * personal items in `items.ts` and what people are born with in `traits.ts`. A perk
 * that is deleted disappears from saves.
 */
export const PERKS: readonly Perk[] = [...SKILL_STEPS, ...PERSONAL_ITEMS, ...TRAITS]

export const PERKS_BY_ID: ReadonlyMap<string, Perk> = new Map(
  PERKS.map((perk) => [perk.id, perk]),
)
