import {
  OWN_MATERIALS_PRICE,
  SCARCITY_DELAY,
  SECTION_AREA,
  SECTION_SETUP,
  TICKS_PER_DAY,
} from '../data/config'
import { BUILDING_MATERIALS, CREW_OPTIONS } from '../data/construction'
import type {
  CompanyId,
  CompanyState,
  CrewOption,
  FactorySite,
  FactoryState,
  GameState,
  GoodId,
  ProductBranch,
  RegionDefinition,
  SiteTier,
  SiteUpgrade,
} from '../types/game'
import { getSiteUpgrades } from './conditions'
import {
  getAreaUpkeep,
  getOpenSections,
  getPlannedArea,
  getSiteBranch,
  getSiteSlots,
  getSiteTier,
} from './factory'
import { getGoodPrice } from './goods'
import { getFactoryModifiers } from './keyPeople'
import { getShortage } from './productMarkets'
import { getRegion } from './regions'
import { getSubsidiaries } from './subsidiaries'
import { isFeatureOn } from './switches'

/**
 * What it costs to build, and how long it takes. Materials are bought at the price of the
 * day, so a building boom makes every new site dearer and slower. Nothing ever stops a
 * building. Whoever makes a material pays less for it and never waits.
 */

type World = Pick<GameState, 'goods' | 'companies'>

export interface Builder {
  id: CompanyId
  company: CompanyState
  factory: FactoryState
}

export interface MaterialSupply {
  goodId: GoodId
  /** 1 = normal. What the builder pays. */
  price: number
  /** Share of the normal price of a building. */
  share: number
  /** The builder or one of its subsidiaries makes it. */
  isOwn: boolean
  /** How much more buyers than goods there are, as a share. 0 if it does not matter. */
  scarcity: number
}

export function getMaterialSupplies(state: World, { id, factory }: Builder): MaterialSupply[] {
  if (!isFeatureOn('construction')) return []
  // Only what comes off a finished line. A new maker has nothing to build its first site from.
  const own = new Set(
    factory.sites.filter(({ lines }) => lines > 0).map((site) => getSiteBranch(factory, site).goodId),
  )
  for (const { company } of getSubsidiaries(state)) {
    if (company.ownerId === id) for (const { goodId } of company.lines) own.add(goodId)
  }
  return BUILDING_MATERIALS.map(({ goodId, share }) => {
    const isOwn = own.has(goodId)
    return {
      goodId,
      share,
      isOwn,
      price: getGoodPrice(state, goodId) * (isOwn ? OWN_MATERIALS_PRICE : 1),
      scarcity: isOwn ? 0 : Math.max(0, Math.expm1(getShortage(state.goods, goodId))),
    }
  })
}

/** What building costs today. 1 = normal. */
export const getBuildingPrice = (state: World, builder: Builder): number =>
  getMaterialSupplies(state, builder).reduce((sum, { share, price }) => sum + share * (price - 1), 1)

/**
 * What `count` sections cost in one order. Each order also pays for cranes and crews, so a
 * large one is cheaper for its size. A site that is built at once costs `tier.cost`.
 */
export const getSectionsCost = (
  state: World,
  builder: Builder,
  tier: SiteTier,
  region: RegionDefinition,
  count: number,
): number =>
  ((tier.cost * (count + SECTION_SETUP)) / (tier.area / SECTION_AREA + SECTION_SETUP)) *
  region.siteCostMult *
  getBuildingPrice(state, builder)

const [USUAL_CREW] = CREW_OPTIONS

/** The ways to build an order now. The first is the usual one. */
export const getCrewOptions = (): readonly [CrewOption, ...CrewOption[]] =>
  isFeatureOn('extraCrews') ? CREW_OPTIONS : [USUAL_CREW]

/** The same for a site that is there already. New sections get its upgrades too. */
export const getExtensionCost = (
  state: World,
  builder: Builder,
  site: FactorySite,
  count: number,
  { priceMult }: CrewOption = USUAL_CREW,
): number =>
  priceMult *
  getSectionsCost(state, builder, getSiteTier(site), getRegion(site), count) *
  getSiteUpgrades(site).reduce((sum, { costShare }) => sum + costShare, 1)

/** An upgrade is for what stands there and what has been ordered. */
export const getUpgradeCost = (
  state: World,
  builder: Builder,
  site: FactorySite,
  { costShare }: SiteUpgrade,
): number =>
  getSectionsCost(state, builder, getSiteTier(site), getRegion(site), getPlannedArea(site) / SECTION_AREA) *
  costShare

/** What has to be built first: enough for one line. It is one piece of work. */
export const getFirstSections = ({ line }: ProductBranch): number =>
  Math.ceil(line.area / SECTION_AREA)

export interface Extension {
  /** In square meters. */
  area: number
  cost: number
  /** On top of what the site costs with all that has been ordered. */
  upkeepAnnual: number
  /** How many more lines would fit. */
  lines: number
}

/** What `count` more sections cost, and the room that they bring. */
export function getExtension(
  state: World,
  builder: Builder,
  site: FactorySite,
  count: number,
  crew: CrewOption = USUAL_CREW,
): Extension {
  const tier = getSiteTier(site)
  const area = count * SECTION_AREA
  const planned = getPlannedArea(site)
  const before = planned > 0 ? getAreaUpkeep(tier, planned) : 0
  return {
    area,
    cost: getExtensionCost(state, builder, site, count, crew),
    upkeepAnnual:
      (getAreaUpkeep(tier, planned + area) - before) *
      getSiteUpgrades(site).reduce((sum, { upkeepShare }) => sum + upkeepShare, 1),
    lines:
      getSiteSlots(builder.factory, site, planned + area) -
      getSiteSlots(builder.factory, site, planned),
  }
}

/** The smallest order that is possible now. */
export const getLeastSections = ({ factory }: Builder, site: FactorySite): number =>
  getPlannedArea(site) > 0 ? 1 : getFirstSections(getSiteBranch(factory, site))

/** How many more sections this much cash pays for, within what the permit allows. */
export function getPayableSections(
  state: World,
  builder: Builder,
  site: FactorySite,
  cash: number,
  crew: CrewOption = USUAL_CREW,
): number {
  const one = getExtensionCost(state, builder, site, 1, crew)
  const next = getExtensionCost(state, builder, site, 2, crew) - one
  return cash < one ? 0 : Math.min(getOpenSections(site), 1 + Math.floor((cash - one) / next))
}

/** Scarce materials arrive late, by how much of the building they are. */
export function getSectionDays(state: World, builder: Builder, tier: SiteTier): number {
  if (!isFeatureOn('construction')) return 1
  const supplies = getMaterialSupplies(state, builder)
  const total = supplies.reduce((sum, { share }) => sum + share, 0) || 1
  const late = supplies.reduce((sum, { share, scarcity }) => sum + (share / total) * scarcity, 0)
  const { buildTimeMult } = getFactoryModifiers(builder.factory)
  return Math.max(1, Math.round(tier.sectionDays * buildTimeMult * (1 + SCARCITY_DELAY * late)))
}

/** How long `count` more sections take, from the moment that the crews have time for them. */
export function getWorkDays(
  state: World,
  builder: Builder,
  site: FactorySite,
  count: number,
  { crews }: CrewOption = USUAL_CREW,
): number {
  const parts = Math.max(1, count - getLeastSections(builder, site) + 1)
  return Math.max(1, Math.round((getSectionDays(state, builder, getSiteTier(site)) * parts) / crews))
}

/** When each of `count` more sections is finished. They are built one after the other. */
export function planSections(
  state: GameState,
  builder: Builder,
  site: FactorySite,
  count: number,
  crew: CrewOption = USUAL_CREW,
): number[] {
  const start = Math.max(state.tick, ...(site.sections ?? []))
  return Array.from(
    { length: count },
    (_, i) => start + getWorkDays(state, builder, site, i + 1, crew) * TICKS_PER_DAY,
  )
}

/** Lines are machines, so building materials do not matter for them. */
export const getLineBuildDays = (factory: FactoryState, { line }: ProductBranch): number =>
  Math.max(1, Math.round(line.buildDays * getFactoryModifiers(factory).buildTimeMult))
