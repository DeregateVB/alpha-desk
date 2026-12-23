import type { Perk } from '../types/game'

/**
 * Skill tree steps, personal items and traits. Append to add content. Never
 * rename or remove an id that has shipped. Empty until the first are designed.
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
export const PERKS: readonly Perk[] = []

export const PERKS_BY_ID: ReadonlyMap<string, Perk> = new Map(
  PERKS.map((perk) => [perk.id, perk]),
)
