import type { SiteUpgrade } from '../types/game'

/**
 * What the player can add to a site, once each. It serves the lines on that site and
 * takes space from new ones. Prices, upkeep and space grow with the site. Give each
 * one a downside and a situation where it is not worth it. The `site-upgrades`
 * scenario checks that. Append to add one, or delete one at any time.
 */
export const SITE_UPGRADES: readonly SiteUpgrade[] = [
  {
    id: 'canteen',
    name: 'Canteen and break rooms',
    description: 'People like to work here and stay longer. Best with many workers.',
    areaShare: 0.08,
    costShare: 0.1,
    upkeepShare: 0.25,
    effects: { mood: 0.22 },
  },
  {
    id: 'air-and-light',
    name: 'Fresh air and daylight',
    description: 'A better mood. Takes no space, but a lot of power. Best with many workers and no room to spare.',
    areaShare: 0,
    costShare: 0.12,
    upkeepShare: 0.5,
    effects: { mood: 0.12 },
  },
  {
    id: 'washable-halls',
    name: 'Washable halls',
    description: 'Half the cleaners keep it clean. Best where lines take a lot of space, such as cars.',
    areaShare: 0.03,
    costShare: 0.12,
    upkeepShare: 0.05,
    effects: { dirtMult: 0.5 },
  },
  {
    id: 'repair-shop',
    name: 'Repair shop',
    description: 'Lines cost less upkeep. Best where lines are expensive, such as cars.',
    areaShare: 0.06,
    costShare: 0.06,
    upkeepShare: 0.15,
    effects: { lineUpkeepMult: 0.55 },
  },
  {
    id: 'second-floor',
    name: 'Second floor',
    description: 'Room for more lines without another permit, but it is loud and cramped.',
    areaShare: -0.3,
    costShare: 0.25,
    upkeepShare: 0.15,
    effects: { mood: -0.1 },
  },
]

export const SITE_UPGRADES_BY_ID: ReadonlyMap<string, SiteUpgrade> = new Map(
  SITE_UPGRADES.map((upgrade) => [upgrade.id, upgrade]),
)
