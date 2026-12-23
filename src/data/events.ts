import type { GameEventDefinition } from '../types/game'

/**
 * What can happen in the world. Append to add content. Never rename or remove
 * an id that has shipped. Empty until the first events are designed.
 *
 * Example: a rule change that hurts one sector for good.
 *
 *   {
 *     id: 'new-regulation',
 *     name: 'New rules',
 *     description: 'Stricter rules make business more expensive.',
 *     reach: 'sector',
 *     timesPerYear: 0.5,
 *     durationDays: 20,
 *     effects: [{ priceMove: -0.1, volatilityMult: 1.4, marginMult: 0.92 }],
 *   }
 */
export const EVENTS: readonly GameEventDefinition[] = []
