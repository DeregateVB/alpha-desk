import type { RecipeInput } from '../types/game'

/**
 * What a site is built from, as shares of its normal price. The rest is land and work. A
 * material that gets dearer makes every new site dearer, and a scarce one takes longer to
 * arrive. Append to add a material, or delete one at any time.
 */
export const BUILDING_MATERIALS: readonly RecipeInput[] = [
  { goodId: 'concrete', share: 0.22 },
  { goodId: 'beams', share: 0.2 },
  { goodId: 'windows', share: 0.1 },
  { goodId: 'wood-parts', share: 0.08 },
]
