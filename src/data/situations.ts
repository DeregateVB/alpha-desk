import type { SituationId } from '../types/game'

/**
 * Moments in which a part of a perk counts. This is the "when" of a perk, and what the part
 * does is the "what" (`PerkPart`). Here are only the words, for "While ..." in front of a part.
 * `src/engine/situations.ts` says when each one is true.
 */
export const SITUATIONS: Readonly<Record<SituationId, string>> = {
  marketUp: 'the market rises',
  marketDown: 'the market falls',
  waited: 'they have not traded for a while',
  winning: 'they are on a winning streak',
  losing: 'they are on a losing streak',
  fresh: 'they are rested',
  tired: 'they are tired',
  quiet: 'the firm is tiny',
  crowded: 'the office is full of people',
}
