import type { SiteTier } from '../types/game'

/**
 * Sites that the player can get a permit for, smallest first. A larger one costs
 * less for each square meter, but its permit takes longer and it costs the same
 * when it stands empty. `cost` is for normal prices of building materials. Never rename or remove a shipped id.
 */
export const SITE_TIERS: readonly [SiteTier, ...SiteTier[]] = [
  { id: 'workshop', name: 'Workshop', area: 1_000, permitFee: 10_000, permitDays: 15, buildDays: 20, cost: 250_000, upkeepAnnual: 40_000 },
  { id: 'hall', name: 'Factory hall', area: 10_000, permitFee: 60_000, permitDays: 40, buildDays: 60, cost: 1_800_000, upkeepAnnual: 250_000 },
  { id: 'plant', name: 'Industrial plant', area: 60_000, permitFee: 250_000, permitDays: 90, buildDays: 150, cost: 9_000_000, upkeepAnnual: 1_200_000 },
]

export const SITE_TIERS_BY_ID: ReadonlyMap<string, SiteTier> = new Map(
  SITE_TIERS.map((tier) => [tier.id, tier]),
)
