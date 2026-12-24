import { REGIONS } from '../data/regions'
import { SITE_TIERS } from '../data/sites'
import { getNewPlantGuidance } from './handledLines'
import { isFeatureOn } from './switches'
import { LEADER_SPENDING, SECTION_AREA } from '../data/config'
import { WISHES } from '../data/wishes'
import type { FactoryState, GameState, JournalKind, ProductBranch, RegionDefinition, SiteTier, WishDefinition } from '../types/game'
import { getLeaderLeanings } from './candidates'
import { getAreaUpkeep, getBranch, getLineSlots, getPermitDays } from './factory'
import { getFirstSections, getSectionDays, getSectionsCost, type Builder } from './construction'
import { getMainGood } from './goods'
import { createMind, describeCharacter, getDeservedTrust, getTrustReasons, getWish } from './minds'
import { viewSeat, type SeatView } from './plantView'
import { getLeaderSlot, getRegionSites, getRegionState, getUsualSpending, HOME_REGION } from './regions'
import { getMainSite } from './plants'
import { canDo } from './staffTasks'
import { getFactoryBonuses, type BonusView } from './selectors'

/** Derived values for the regions that the player's factory can be in. Only reads. */

export interface RegionView {
  id: string
  name: string
  description: string
  isHome: boolean
  /** What it changes for a plant there, costs and permits included. */
  bonuses: BonusView[]
  /** Built plants. */
  plantCount: number
  lines: number
  /** How well one more plant there would be guided. 1 = as well as it needs. */
  guidance: number
  permits: PermitView[]
  /** Null at home, or while no plant stands there. */
  leaderSeat: SeatView | null
  /** Null without a leader. */
  mind: MindView | null
  /** At home: what the manager of the main plant may spend. Null without one, or where a leader decides. */
  managerSpending: { managerName: string; value: number; options: readonly number[] } | null
  /** What the leader or that manager decided lately and why, the newest first. */
  decided: { key: string; tick: number; text: string }[]
}

/** What the player asks a leader for, and how far they listen. */
export interface MindView {
  character: string
  wishId: string | null
  wishes: readonly WishDefinition[]
  trust: number
  /** Where trust is going. */
  deserved: number
  reasons: { label: string; change: number }[]
  /** Of the company's cash, for lines at once. */
  spending: number
  spendingOptions: readonly number[]
}

/** A site that the player can apply for. */
export interface PermitView {
  tier: SiteTier
  days: number
  /** The smallest first order, and all that the permit allows in one order. */
  first: { area: number; cost: number; days: number; upkeepAnnual: number }
  full: { cost: number; days: number; upkeepAnnual: number }
  /** How many lines would fit on the full site. */
  slots: number
  canApply: boolean
}

const DECIDED_SHOWN = 5
const LEADER_KINDS: ReadonlySet<JournalKind> = new Set(['leaderHired', 'leaderBuilt'])

const viewChange = (label: string, factor: number): BonusView[] =>
  factor === 1 ? [] : [{ label, change: factor - 1, seconds: null, dormant: false }]

/** `product` is what the new site makes at first. */
const getPermits = (
  state: GameState,
  builder: Builder,
  product: ProductBranch,
  region: RegionDefinition,
  cash: number,
): PermitView[] =>
  SITE_TIERS.map((tier) => {
    const slots = getLineSlots(product, tier)
    const least = getFirstSections(product)
    const sectionDays = getSectionDays(state, builder, tier)
    const view = (count: number) => ({
      area: count * SECTION_AREA,
      cost: getSectionsCost(state, builder, tier, region, count),
      days: sectionDays * Math.max(1, count - least + 1),
      upkeepAnnual: getAreaUpkeep(tier, count * SECTION_AREA) * (region.modifiers.siteUpkeepMult ?? 1),
    })
    return {
      tier,
      days: getPermitDays(builder.factory, tier, region),
      first: view(least),
      full: view(tier.area / SECTION_AREA),
      slots,
      canApply: slots > 0 && cash >= tier.permitFee,
    }
  })

function getLeaderSeat(
  state: GameState,
  factory: FactoryState,
  region: RegionDefinition,
  cash: number,
): SeatView {
  const leader = getRegionState(factory, region)?.leader ?? null
  const seat = viewSeat(
    state,
    factory,
    cash,
    {
      id: getLeaderSlot(region),
      name: `Leader of the ${region.name}`,
      description:
        'Hires a team for each plant here when it is worth the wages, buys lines, and looks after plants without a manager. A better one chooses better, and people everywhere here get more done. What the leader learns counts for all plants here.',
    },
    leader && { person: leader, skill: leader.skill, how: 'job' },
  )
  return {
    ...seat,
    candidates: seat.candidates.map((candidate) => ({ ...candidate, note: describeCharacter(getLeaderLeanings(candidate.manager)) || null })),
  }
}

function getMindView(factory: FactoryState, region: RegionDefinition): MindView | null {
  const now = getRegionState(factory, region)
  if (!now?.leader) return null
  const character = getLeaderLeanings(now.leader)
  const mind = now.leader.mind ?? createMind()
  return {
    character: describeCharacter(character),
    wishId: getWish(mind)?.id ?? null,
    wishes: WISHES,
    trust: mind.trust,
    deserved: getDeservedTrust(character, mind),
    reasons: getTrustReasons(character, mind),
    spending: now.spending,
    spendingOptions: LEADER_SPENDING,
  }
}

function getManagerSpending(
  factory: FactoryState,
  region: RegionDefinition,
): RegionView['managerSpending'] {
  const manager = getMainSite(factory)?.team.manager
  if (!manager || !canDo(manager, 'growHome')) return null
  const value = getRegionState(factory, region)?.spending ?? getUsualSpending(region)
  return { managerName: manager.name, value, options: LEADER_SPENDING }
}

export const getRegionViews = (state: GameState, main: Builder, cash: number): RegionView[] => {
  const { factory } = main
  const product = getBranch(factory, getMainGood(main.company))
  return REGIONS.map((region) => {
    const { id, name, description } = region
    const isHome = id === HOME_REGION.id
    const open = getRegionSites(factory, region).filter(({ status }) => status === 'open')
    return {
      id,
      name,
      description,
      isHome,
      bonuses: [
        ...viewChange('Price of sites', region.siteCostMult),
        ...viewChange('Wait for permits', region.permitTimeMult),
        ...getFactoryBonuses(region.modifiers),
      ],
      plantCount: open.length,
      lines: open.reduce((sum, { lines }) => sum + lines, 0),
      guidance: isFeatureOn('handledLines') ? getNewPlantGuidance(factory, region) : 1,
      permits: getPermits(state, main, product, region, cash),
      leaderSeat: !isHome && open.length > 0 ? getLeaderSeat(state, factory, region, cash) : null,
      mind: isHome ? null : getMindView(factory, region),
      managerSpending: isHome ? getManagerSpending(factory, region) : null,
      decided: state.journal
        .filter(({ kind, subjectId }) => LEADER_KINDS.has(kind) && subjectId === id)
        .slice(0, DECIDED_SHOWN)
        .map(({ tick, label, targetId }, i) => ({ key: `${tick}-${targetId}-${i}`, tick, text: label })),
    }
  })
}
