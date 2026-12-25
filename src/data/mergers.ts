import type { MergerDefinition } from '../types/game'

/**
 * Why one company buys another. Each reason looks at what is true, so no merger comes out of
 * nowhere. Append or delete one at any time: nothing else names them.
 */
export const MERGERS: readonly MergerDefinition[] = [
  {
    id: 'rescue',
    needs: 'losses',
    reason: '{buyer} saves {target}, which loses money.',
    weight: 40,
    premium: 0.15,
  },
  {
    id: 'know-how',
    needs: 'betterProduct',
    reason: '{buyer} wants the know-how of {target}, which makes better products.',
    weight: 2,
    premium: 0.35,
  },
  {
    id: 'rival',
    needs: 'sameProduct',
    reason: '{buyer} buys a smaller rival, to share the costs.',
    weight: 2,
    premium: 0.25,
  },
]

export const MERGERS_BY_ID: ReadonlyMap<string, MergerDefinition> = new Map(
  MERGERS.map((merger) => [merger.id, merger]),
)
