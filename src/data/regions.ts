import type { LeaderGrade, RegionDefinition } from '../types/game'

/**
 * Where a plant can stand. The first one is the home region, where the player looks after
 * everything and there is no leader. `modifiers` count for every plant in the region, like
 * something that everyone there has learned. No region may be the best at everything. Never
 * rename or remove a shipped id: plants there would move home.
 */
export const REGIONS: readonly [RegionDefinition, ...RegionDefinition[]] = [
  {
    id: 'home',
    name: 'Home region',
    description: 'Where it all began. Everything costs what it usually costs.',
    siteCostMult: 1,
    permitTimeMult: 1,
    modifiers: {},
  },
  {
    id: 'north-coast',
    name: 'North coast',
    description: 'The wind brings cheap power for the lines, but building there is hard.',
    siteCostMult: 1.3,
    permitTimeMult: 1,
    modifiers: { lineUpkeepMult: 0.85 },
  },
  {
    id: 'old-valley',
    name: 'Old industrial valley',
    description: 'Empty halls are cheap and people know the work. The halls leak, and the authorities take their time.',
    siteCostMult: 0.6,
    permitTimeMult: 1.5,
    modifiers: { workMult: 1.05, siteUpkeepMult: 1.35 },
  },
  {
    id: 'capital',
    name: 'Capital area',
    description: 'The best workers and quick permits, at the highest prices in the country.',
    siteCostMult: 1.7,
    permitTimeMult: 0.5,
    modifiers: { workMult: 1.1, siteUpkeepMult: 1.5 },
  },
  {
    id: 'southern-plains',
    name: 'Southern plains',
    description: 'A lot of cheap land, but few people who have worked in a factory before.',
    siteCostMult: 0.7,
    permitTimeMult: 0.8,
    modifiers: { siteUpkeepMult: 0.7, workMult: 0.95 },
  },
]

export const REGIONS_BY_ID: ReadonlyMap<string, RegionDefinition> = new Map(
  REGIONS.map((region) => [region.id, region]),
)

/**
 * How far the character of a leader can go, as in `decision.ts`: above 0 on `generous` they like
 * to hire expensive people, and on `growth` they love to build. Below 0 it is the opposite.
 * Skill does not change that. Whatever is weaker than `LEAST_LEANING` does not show at all.
 */
export const LEADER_CHARACTER = { generous: 0.8, growth: 0.6 } as const
export const LEAST_LEANING = 0.2

/**
 * How good the people are who can lead a region. `candidates.ts` makes up who they are.
 * `leanings` are only for people from older saves, whose character came from here.
 */
export const LEADER_GRADES: readonly LeaderGrade[] = [
  { id: 'leader-petra', skill: 22, salaryAnnual: 70_000, leanings: { generous: -0.6, growth: -0.3 } },
  { id: 'leader-tomas', skill: 36, salaryAnnual: 120_000, leanings: { generous: 0.7, growth: 0.4 } },
  { id: 'leader-aisha', skill: 50, salaryAnnual: 210_000, leanings: { growth: 0.6 } },
  { id: 'leader-bjorn', skill: 64, salaryAnnual: 340_000, leanings: { generous: -0.8 } },
  { id: 'leader-lucia', skill: 78, salaryAnnual: 520_000, leanings: { generous: 0.7 } },
  { id: 'leader-kwame', skill: 92, salaryAnnual: 800_000, leanings: { growth: -0.4 } },
]
