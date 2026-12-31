/** How well an analyst reads deals and outlooks early, and what that is worth. `engine/catalystIntel.ts` reads them. */
export const INTEL = {
  /** Sureness of a perfect analyst without mastery, from their scout skill squared. */
  skill: 0.7,
  /** Added for each rank of mastery. */
  rank: 0.03,
  /** One who covers only the sector of the stock. */
  specialist: 1.25,
  most: 0.95,
  /** How much easier a trader thinks of it with a sure analyst. 0.6 = 60% easier. */
  easing: 0.6,
  hardness: { deals: 1.5, outlook: 1.8 },
} as const
