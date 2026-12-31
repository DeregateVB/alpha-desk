import type { Perk } from '../types/game'
import { HONOUR_PERKS } from './honours'
import { PERSONAL_ITEMS } from './items'
import { SKILL_LINES } from './skillLines'
import { SKILL_STEPS } from './skillTrees'
import { ARCHETYPES_BY_ID, getNatureId } from './staff'
import { TRAITS } from './traits'

/**
 * Everything a person can have. Skill tree steps are written in `skillTrees.ts`,
 * those of hidden lines in `skillLines.ts`,
 * personal items in `items.ts` and what people are born with in `traits.ts`. A perk
 * that is deleted disappears from saves.
 */
export const PERKS: readonly Perk[] = [
  ...[...ARCHETYPES_BY_ID.values()].flatMap(({ id, name, description, nature }): Perk[] =>
    nature ? [{ id: getNatureId(id), kind: 'type', name, description, ...nature }] : [],
  ),
  ...SKILL_STEPS,
  ...SKILL_LINES.flatMap(({ steps }) => steps.map((step): Perk => ({ ...step, kind: 'line' }))),
  ...PERSONAL_ITEMS,
  ...TRAITS,
  ...HONOUR_PERKS,
]

export const PERKS_BY_ID: ReadonlyMap<string, Perk> = new Map(
  PERKS.map((perk) => [perk.id, perk]),
)
