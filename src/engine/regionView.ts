import { REGIONS } from '../data/regions'
import { SITE_TIERS } from '../data/sites'
import type { FactoryState, GameState, ProductBranch, RegionDefinition, SiteTier } from '../types/game'
import { getLeaderLeanings } from './candidates'
import { getBranch, getLineSlots, getMainCompany, getPermitDays, getSiteCost } from './factory'
import { getMainGood } from './goods'
import { viewSeat, type SeatView } from './plantView'
import { getLeaderSlot, getRegionSites, getRegionState, HOME_REGION } from './regions'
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
  permits: PermitView[]
  /** Null at home, or while no plant stands there. */
  leaderSeat: SeatView | null
  /** Whom the leader hired lately, the newest first. */
  hired: { key: string; tick: number; text: string }[]
}

/** A site that the player can apply for. */
export interface PermitView {
  tier: SiteTier
  days: number
  cost: number
  upkeepAnnual: number
  /** How many lines would fit. */
  slots: number
  canApply: boolean
}

const HIRED_SHOWN = 3

const viewChange = (label: string, factor: number): BonusView[] =>
  factor === 1 ? [] : [{ label, change: factor - 1, seconds: null, dormant: false }]

/** What a leader is like to work for, from their character. */
export function describeCharacter(id: string): string | null {
  const { generous = 0 } = getLeaderLeanings({ id })
  if (generous === 0) return null
  return generous > 0 ? 'Likes to hire expensive people' : 'Hates to pay high wages'
}

/** `product` is what the new site makes at first. */
const getPermits = (
  factory: FactoryState,
  product: ProductBranch,
  region: RegionDefinition,
  cash: number,
): PermitView[] =>
  SITE_TIERS.map((tier) => {
    const slots = getLineSlots(product, tier)
    return {
      tier,
      days: getPermitDays(factory, tier, region),
      cost: getSiteCost(tier, region),
      upkeepAnnual: tier.upkeepAnnual * (region.modifiers.siteUpkeepMult ?? 1),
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
        'Hires a team for each plant here when it is worth the wages, and looks after plants without a manager. A better one chooses better, and people everywhere here get more done. What the leader learns counts for all plants here.',
    },
    leader && { person: leader, skill: leader.skill, how: 'job' },
  )
  return {
    ...seat,
    candidates: seat.candidates.map((candidate) => ({ ...candidate, note: describeCharacter(candidate.manager.id) })),
  }
}

export const getRegionViews = (state: GameState, factory: FactoryState, cash: number): RegionView[] => {
  const main = getMainCompany(state)
  const product = getBranch(factory, main ? getMainGood(main.company) : undefined)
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
      permits: getPermits(factory, product, region, cash),
      leaderSeat: !isHome && open.length > 0 ? getLeaderSeat(state, factory, region, cash) : null,
      hired: state.journal
        .filter(({ kind, subjectId }) => kind === 'leaderHired' && subjectId === id)
        .slice(-HIRED_SHOWN)
        .reverse()
        .map(({ tick, label, targetId }) => ({ key: `${tick}-${targetId}`, tick, text: label })),
    }
  })
}
