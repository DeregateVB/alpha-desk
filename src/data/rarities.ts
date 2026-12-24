import type { Rarity } from '../types/game'

/**
 * How special something is, from the usual to what almost nobody ever sees. Shared by
 * everything that comes in tiers, so that a colour always means the same.
 */
interface RarityInfo {
  name: string
  /**
   * The most that one entry may change any single number, up or down. The content test
   * checks it. Above this, make something unusual instead of something stronger: an
   * `ability` opens what nobody else can do.
   */
  mostChange: number
}

/** To add a tier, add its word to `Rarity`, an entry here and a colour in `rarityColors.ts`. */
export const RARITIES: Readonly<Record<Rarity, RarityInfo>> = {
  common: { name: 'Common', mostChange: 0.2 },
  uncommon: { name: 'Uncommon', mostChange: 0.25 },
  rare: { name: 'Rare', mostChange: 0.3 },
  epic: { name: 'Epic', mostChange: 0.4 },
  legendary: { name: 'Legendary', mostChange: 0.5 },
  mythical: { name: 'Mythical', mostChange: 0.6 },
}

export const RARITY_IDS = Object.keys(RARITIES) as Rarity[]
