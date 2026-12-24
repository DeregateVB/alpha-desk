import type { SiteTier } from '../types/game'
import { goalPrice } from './money'
import { lasts } from './pace'

/**
 * Sites that the player can get a permit for, smallest first. A larger one has room to
 * grow and costs less for each square meter, but its permit takes longer and the land costs
 * more while little stands on it. `cost` and `upkeepAnnual` are for a site that is full, at
 * normal prices of building materials. Never rename or remove a shipped id.
 */
export const SITE_TIERS: readonly [SiteTier, ...SiteTier[]] = [
  { id: 'workshop', name: 'Small hall', area: 1_000, permitFee: 10_000, permitDays: lasts('short', 0.3), sectionDays: lasts('short', 2), cost: goalPrice('large', 'medium', 2), upkeepAnnual: 40_000 },
  { id: 'hall', name: 'Factory hall', area: 10_000, permitFee: 75_000, permitDays: lasts('short', 0.7), sectionDays: lasts('medium', 0.4), cost: goalPrice('giant', 'medium', 1.5), upkeepAnnual: 250_000 },
  { id: 'plant', name: 'Industrial plant', area: 60_000, permitFee: 300_000, permitDays: lasts('short', 1.5), sectionDays: lasts('medium', 0.4), cost: goalPrice('giant', 'long', 0.8), upkeepAnnual: 1_200_000 },
]

export const SITE_TIERS_BY_ID: ReadonlyMap<string, SiteTier> = new Map(
  SITE_TIERS.map((tier) => [tier.id, tier]),
)
