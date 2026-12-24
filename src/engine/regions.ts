import { USUAL_LEADER_SPENDING } from '../data/config'
import { REGIONS, REGIONS_BY_ID } from '../data/regions'
import type { FactorySite, FactoryState, KeyPerson, RegionDefinition, RegionState } from '../types/game'

/**
 * Facts about regions and their leaders. A leader has a slot like everyone else in a
 * factory, so hiring, learning and letting go need no code of their own. What leaders
 * decide is in `regionStage.ts`.
 */

/** Names the skill tree of the leaders. */
export const LEADER_ROLE = 'leader'
const SLOT_START = `${LEADER_ROLE}:`

export const HOME_REGION: RegionDefinition = REGIONS[0]

/** Regions that can have a leader. At home the player decides. */
export const LED_REGIONS: readonly RegionDefinition[] = REGIONS.slice(1)

export const getLeaderSlot = ({ id }: Pick<RegionDefinition, 'id'>): string => SLOT_START + id

/** The region of a leader's slot. Undefined for every other job. */
export const getSlotRegion = (slot: string): RegionDefinition | undefined =>
  slot.startsWith(SLOT_START)
    ? LED_REGIONS.find(({ id }) => id === slot.slice(SLOT_START.length))
    : undefined

/** Whose skill tree and traits count for a slot. All leaders share one. */
export const getSlotRole = (slot: string): string => (getSlotRegion(slot) ? LEADER_ROLE : slot)

/** Plants from before regions stand at home. */
export const getRegion = ({ regionId }: Pick<FactorySite, 'regionId'>): RegionDefinition =>
  (regionId === undefined ? undefined : REGIONS_BY_ID.get(regionId)) ?? HOME_REGION

export const getRegionState = (
  { regions }: FactoryState,
  { id }: RegionDefinition,
): RegionState | undefined => (Object.hasOwn(regions, id) ? regions[id] : undefined)

/** Who leads the region that a plant stands in. */
export const getSiteLeader = (factory: FactoryState, site: FactorySite): KeyPerson | null =>
  getRegionState(factory, getRegion(site))?.leader ?? null

export const getRegionSites = ({ sites }: FactoryState, { id }: RegionDefinition): FactorySite[] =>
  sites.filter((site) => getRegion(site).id === id)

/** At home nobody spends anything until the player allows it. */
export const getUsualSpending = ({ id }: RegionDefinition): number =>
  id === HOME_REGION.id ? 0 : USUAL_LEADER_SPENDING

export const createRegionState = (region: RegionDefinition): RegionState => ({
  leader: null,
  reviewTick: 0,
  rngState: null,
  spending: getUsualSpending(region),
})

/** A new leader looks at the teams at once. Without one, the region waits. */
export function setLeader(
  factory: FactoryState,
  region: RegionDefinition,
  leader: KeyPerson | null,
): FactoryState {
  const before = getRegionState(factory, region) ?? createRegionState(region)
  const reviewTick = before.leader?.id === leader?.id ? before.reviewTick : 0
  return { ...factory, regions: { ...factory.regions, [region.id]: { ...before, leader, reviewTick } } }
}
