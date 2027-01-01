import { lastsTicks } from '../data/pace'
import { ALLOCATION, MANDATES, MANDATES_OFFERED, PRIMARY_QUEUE_TIERS, type MandateDefinition, type PrimaryQueueTier } from '../data/mandates'
import type { AssetDefinition, CharterResult, GameState, StaffMember } from '../types/game'
import { FIRM_ID } from './accounts'
import { getReputation } from './firmPath'
import { getHorizonEra } from './horizons'
import { isSqueeze } from './shorting'
import { isFeatureOn } from './switches'
import { getIncomeLean } from './tastes'

/** Charters of the desk and first place in line for new stocks. Both only for the traders of the firm. */

export const getTopTraderLevel = ({ staff }: Pick<GameState, 'staff'>): number =>
  staff.reduce((top, member) => (member.accountId === FIRM_ID && member.role === 'trader' ? Math.max(top, member.level) : top), 0)

export const isUnlocked = (state: GameState, { level, reputation }: MandateDefinition): boolean =>
  getTopTraderLevel(state) >= level && getReputation(state) >= reputation

/** The ones that can be taken on now. More than fit take turns. */
export function getOfferedMandates(state: GameState): MandateDefinition[] {
  if (!isFeatureOn('mandates')) return []
  const open = MANDATES.filter((mandate) => isUnlocked(state, mandate))
  if (open.length <= MANDATES_OFFERED) return open
  const from = Math.floor(state.tick / lastsTicks('long')) % open.length
  return Array.from({ length: MANDATES_OFFERED }, (_, i) => open[(from + i) % open.length]!)
}

export const getMandate = (state: GameState): MandateDefinition | null =>
  (isFeatureOn('mandates') && MANDATES.find(({ id }) => id === state.mandate)) || null

/**
 * From 0 to 1: how early in the line for new stocks the firm stands. Reputation and the best trader
 * set it, and the charter and the era may add to it.
 */
export function getAllocationPriority(state: GameState): number {
  if (!isFeatureOn('mandates')) return 0
  const own = (Math.min(1, getReputation(state) / ALLOCATION.reputation) + Math.min(1, getTopTraderLevel(state) / ALLOCATION.level)) / 2
  return Math.min(1, own + (getMandate(state)?.allocationPriority ?? 0) + getHorizonEra(state).queueBonus)
}

export function getPrimaryQueueTier(state: GameState): PrimaryQueueTier {
  const priority = getAllocationPriority(state)
  return PRIMARY_QUEUE_TIERS.reduce<PrimaryQueueTier>((best, tier) => (priority >= tier.from ? tier : best), PRIMARY_QUEUE_TIERS[0])
}

/** Went public or was spun off a short while ago. */
export const isNewListing = (state: GameState, id: string): boolean =>
  state.journal.some(({ kind, subjectId, tick }) => (kind === 'listed' || kind === 'spunOff') && subjectId === id && state.tick - tick < lastsTicks('medium'))

/** How well a stock fits a charter, from -1 to 1. */
function getFit(state: GameState, { lean }: MandateDefinition, def: AssetDefinition): number {
  if (def.kind !== 'stock') return 0
  if (lean === 'income') return getIncomeLean(def)
  // 0.34 is the middle of all stocks.
  if (lean === 'calm') return Math.max(-1, Math.min(1, (0.34 - def.volatility) / 0.2))
  if (lean === 'midSize') return def.company.sharesOutstanding * def.basePrice >= 3.6e9 && def.company.sharesOutstanding * def.basePrice <= 29e9 ? 1 : 0
  return isSqueeze(state, def) ? -1 : 0
}

/** Above 0 speaks against buying, like every doubt. */
export function getMandateDoubt(state: GameState, trader: StaffMember, def: AssetDefinition): number {
  if (trader.accountId !== FIRM_ID || !isFeatureOn('mandates')) return 0
  const mandate = getMandate(state)
  const charter = mandate ? -mandate.weight * getFit(state, mandate, def) : 0
  const priority = isNewListing(state, def.id) ? getAllocationPriority(state) : 0
  return charter - ALLOCATION.weight * priority
}

export interface MandatesView {
  offered: (MandateDefinition & { isChosen: boolean })[]
  /** The next one to reach. Null once all are open. */
  next: MandateDefinition | null
  /** From 0 to 1. */
  priority: number
  /** Name of the place in line. */
  queue: string
  results: Record<string, CharterResult>
  /** What borrowed shares have cost the puts so far. */
  borrowDragTotal: number
}

/** What borrowed shares have cost so far, and what is still owed. */
export const getBorrowDragTotal = ({ options }: Pick<GameState, 'options'>): number =>
  (options?.seller.borrow ?? 0) + (options?.contracts.reduce((sum, { borrowOwed = 0 }) => sum + borrowOwed, 0) ?? 0)

/** By charter: how many trades that were bought under it are over, and what they brought together. */
export const getCharterAttribution = ({ desk }: Pick<GameState, 'desk'>): Record<string, CharterResult> => desk.charterResults ?? {}

export function getMandatesView(state: GameState): MandatesView | null {
  if (!isFeatureOn('mandates')) return null
  const chosen = getMandate(state)
  const offered = getOfferedMandates(state)
  if (chosen && !offered.includes(chosen)) offered.unshift(chosen)
  return {
    offered: offered.map((mandate) => ({ ...mandate, isChosen: mandate === chosen })),
    next: MANDATES.find((mandate) => !isUnlocked(state, mandate)) ?? null,
    priority: getAllocationPriority(state),
    queue: getPrimaryQueueTier(state).name,
    results: getCharterAttribution(state),
    borrowDragTotal: getBorrowDragTotal(state),
  }
}
