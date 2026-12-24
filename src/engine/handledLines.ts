import { GUIDED_LINES, LEAST_GUIDANCE, OVERLOAD_LEAST, OVERLOAD_WORK } from '../data/config'
import { LINES_BY_LEVEL, LINES_BY_SKILL, PLANTS_BY_LEVEL } from '../data/skillCurves'
import type { FactorySite, FactoryState, KeyPerson, RegionDefinition } from '../types/game'
import { readCurve } from './decision'
import { getMainSite, getPlantLead } from './plants'
import { getRegion, getRegionState } from './regions'
import { isFeatureOn } from './switches'

/**
 * How many lines a plant runs well, by who leads it. It takes experience, so the people decide
 * how large a company can get over months, and not its money. More lines still work, but
 * everyone at the plant gets less done.
 */

/** Lines that one person runs well. Whoever leads several plants shares their time between them. */
export const getLinesOfLeader = (level: number, skill: number, plants = 1): number =>
  (readCurve(LINES_BY_LEVEL, level) * readCurve(LINES_BY_SKILL, skill)) / Math.max(1, plants)

/** Plants that one person can guide well, beside everything else. */
export const getPlantsOfGuide = (level: number): number => readCurve(PLANTS_BY_LEVEL, level)

/** Who guides the plants of a region: its leader, or the manager of the main plant. */
const getGuide = (factory: FactoryState, region: RegionDefinition): KeyPerson | null =>
  getRegionState(factory, region)?.leader ?? getMainSite(factory)?.team.manager ?? null

/**
 * How much help a plant gets after this many others. The oldest ones come first, so a new
 * plant never makes the others worse, but one too many hardly gets anywhere itself.
 */
function guide(factory: FactoryState, region: RegionDefinition, isBefore: (site: FactorySite) => boolean): number {
  const person = getGuide(factory, region)
  const before = factory.sites
    .filter((site) => isBefore(site) && getGuide(factory, getRegion(site))?.id === person?.id)
    // A small plant takes less time, and one that nobody has built yet will need all of it.
    .reduce((sum, { status, lines }) => sum + (status === 'open' ? Math.min(1, lines / GUIDED_LINES) : 1), 0)
  return Math.min(1, Math.max(LEAST_GUIDANCE, getPlantsOfGuide(person?.level ?? 1) - before))
}

/** How well a plant is guided. 1 = as well as it needs. */
export const getGuidance = (factory: FactoryState, { id, regionId }: FactorySite): number =>
  guide(factory, getRegion({ regionId }), (other) => other.lines > 0 && other.id < id)

/** The same for one more plant in a region, before anyone builds it. Every permit counts as a plant. */
export const getNewPlantGuidance = (factory: FactoryState, region: RegionDefinition): number =>
  guide(factory, region, () => true)

/** Lines that a plant runs well with whoever leads it now. */
export function getHandledLines(factory: FactoryState, site: FactorySite): number {
  const least = Math.max(1, site.usedTo ?? 0)
  const lead = getPlantLead(factory, site)
  const guidance = getGuidance(factory, site)
  if (!lead) return Math.max(least, getLinesOfLeader(1, 1) * guidance)
  const shared = factory.sites.filter(
    (other) => other.lines > 0 && getPlantLead(factory, other)?.person.id === lead.person.id,
  ).length
  return Math.max(least, getLinesOfLeader(lead.person.level, lead.skill, shared) * guidance)
}

/** How much people at a plant get done with this many lines there. 1 = all goes well. */
export function getOverloadWork(factory: FactoryState, site: FactorySite, lines = site.lines): number {
  if (!isFeatureOn('handledLines') || lines <= 0) return 1
  const handled = getHandledLines(factory, site)
  return Math.min(1, Math.max(OVERLOAD_LEAST, (handled / lines) ** OVERLOAD_WORK))
}
