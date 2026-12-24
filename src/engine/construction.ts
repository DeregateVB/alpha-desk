import { OWN_MATERIALS_PRICE, SCARCITY_DELAY } from '../data/config'
import { BUILDING_MATERIALS } from '../data/construction'
import type {
  CompanyId,
  CompanyState,
  FactorySite,
  FactoryState,
  GameState,
  GoodId,
  ProductBranch,
  RegionDefinition,
  SiteTier,
  SiteUpgrade,
} from '../types/game'
import { getSiteBranch, getSiteTier } from './factory'
import { getGoodPrice } from './goods'
import { getFactoryModifiers } from './keyPeople'
import { getShortage } from './productMarkets'
import { getRegion } from './regions'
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
  for (const other of Object.values(state.companies)) {
    if (other.ownerId === id) for (const { goodId } of other.lines) own.add(goodId)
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

export const getSiteCost = (
  state: World,
  builder: Builder,
  tier: SiteTier,
  region: RegionDefinition,
): number => tier.cost * region.siteCostMult * getBuildingPrice(state, builder)

export const getUpgradeCost = (
  state: World,
  builder: Builder,
  site: FactorySite,
  { costShare }: SiteUpgrade,
): number => getSiteCost(state, builder, getSiteTier(site), getRegion(site)) * costShare

/** Scarce materials arrive late, by how much of the building they are. */
export function getSiteBuildDays(state: World, builder: Builder, tier: SiteTier): number {
  if (!isFeatureOn('construction')) return 1
  const supplies = getMaterialSupplies(state, builder)
  const total = supplies.reduce((sum, { share }) => sum + share, 0) || 1
  const late = supplies.reduce((sum, { share, scarcity }) => sum + (share / total) * scarcity, 0)
  const { buildTimeMult } = getFactoryModifiers(builder.factory)
  return Math.max(1, Math.round(tier.buildDays * buildTimeMult * (1 + SCARCITY_DELAY * late)))
}

/** Lines are machines, so building materials do not matter for them. */
export const getLineBuildDays = (factory: FactoryState, { line }: ProductBranch): number =>
  Math.max(1, Math.round(line.buildDays * getFactoryModifiers(factory).buildTimeMult))
