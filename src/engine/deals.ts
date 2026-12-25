import { DEAL_FIND_DAYS, DEAL_HAGGLE, DEAL_KEEP_DAYS, DEAL_PART, DEAL_PART_BOLD, DEAL_RIVAL_DAYS, DEAL_SHARE, DEAL_TALK_DAYS, EARLY_FIND_DAYS, EARLY_OPEN_DAYS, PATIENT_TALKS } from '../data/config'
import { DEAL_ATTENTION } from '../data/skillCurves'
import type { DealHeld, DealKind, DealsState, GameState, StaffMember } from '../types/game'
import { hasAbility } from './abilities'
import { FIRM_ID } from './accounts'
import { readCurve } from './curve'
import { getHandledMoney } from './handledMoney'
import type { Parts } from './helping'
import { getNature, getPersonModifiers } from './person'
import { getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * What a dealmaker does. They have a few parts of time, more with their level. A part goes to
 * looking for sellers, or to a seller whom they talk to already, who then sells for less.
 * They have a purse of their own, which nobody else may invest. `dealStage.ts` decides what
 * they do with it, and `sellers.ts` says who sells for less than the usual price, and why.
 */

/** Stand for the search among those who get time. */
export const SEARCHES = { block: 'blocks', early: 'early' } as const satisfies Record<DealKind, string>

export const getTalkId = (id: number): string => `deal-${id}`
export const isDealPart = (id: string): boolean => id === SEARCHES.block || id === SEARCHES.early || id.startsWith('deal-')

export const createDeals = (seed: number): DealsState => ({
  // Mixed, so that deals never change the luck of the market.
  rngState: (seed ^ 0x6b43a9b5) >>> 0,
  nextId: 1,
  talks: [],
  held: [],
  results: [],
  done: 0,
  earned: 0,
})

/** Who makes the deals of the firm. Also somebody at rest, because their purse stays theirs. */
export const getDealmaker = ({ staff }: Pick<GameState, 'staff'>): StaffMember | undefined =>
  isFeatureOn('dealmakers')
    ? staff
        .filter((member) => canDo(member, 'makeDeals') && member.accountId === FIRM_ID)
        .sort((a, b) => Number(isWorking(b)) - Number(isWorking(a)) || getEffectiveness(b) - getEffectiveness(a))[0]
    : undefined

/** Into how many parts they divide their time. */
export const getDealAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(DEAL_ATTENTION, level))

export const getDealParts = ({ attention }: Pick<GameState, 'attention'>, dealmaker: StaffMember): Parts =>
  (Object.hasOwn(attention.people, dealmaker.id) && attention.people[dealmaker.id]?.parts) || {}

/** How likely they find a seller within one market day, with so many parts of their time for it. */
export function getFindChance(dealmaker: StaffMember, kind: DealKind, units: number): number {
  const { findDealMult, earlyDealMult } = getPersonModifiers(dealmaker)
  const days = kind === 'block' ? DEAL_FIND_DAYS / findDealMult : EARLY_FIND_DAYS / earlyDealMult
  return Math.min(1, (getEffectiveness(dealmaker) * units) / days)
}

/** What a seller gives up in the end, with so many parts of their time. 0.04 = 4% off the price. */
export const getHaggling = (dealmaker: StaffMember, units: number): number =>
  Math.min(0.3, DEAL_HAGGLE * getEffectiveness(dealmaker) * getPersonModifiers(dealmaker).haggleMult * (hasAbility(dealmaker, 'chessClock') ? PATIENT_TALKS : 1) * (units / (units + 1)))

export const getTalkDays = (dealmaker: StaffMember): number =>
  Math.round(DEAL_TALK_DAYS * (hasAbility(dealmaker, 'chessClock') ? PATIENT_TALKS : 1))

/** How likely somebody else buys it within one market day. Whoever talks to the seller often is in front. */
export const getRivalChance = (units: number): number => 1 / (DEAL_RIVAL_DAYS * (1 + units))

/** How likely they bring a company to the stock market within one day, once the firm owns a part of it. */
export const getOpeningChance = (dealmaker: StaffMember): number =>
  Math.min(1, (getEffectiveness(dealmaker) * getPersonModifiers(dealmaker).earlyDealMult) / EARLY_OPEN_DAYS)

/** How long they promise to keep what they buy. */
export const getKeepDays = (): number => DEAL_KEEP_DAYS

// Their money ----------------------------------------------------------------------------

export interface Purse {
  /** All that they may have in deals at once. */
  limit: number
  /** What is in deals now. */
  used: number
  free: number
  /** What they would handle well, however rich the firm is. */
  handles: number
  /** The most that goes into one deal. */
  perDeal: number
}

export const getDealShare = ({ mandate }: Pick<StaffMember, 'mandate'>): number => mandate.dealShare ?? DEAL_SHARE

/** `total` is the money of the firm that can be invested: cash and everything that people have invested. */
export function getPurse(state: Pick<GameState, 'staff' | 'deals' | 'desk' | 'assets'>, total: number): Purse | null {
  const dealmaker = getDealmaker(state)
  if (!dealmaker) return null
  const makers = new Set(state.staff.filter((member) => canDo(member, 'makeDeals')).map(({ id }) => id))
  const inShares = state.desk.positions.reduce(
    (sum, { traderId, assetId, shares }) => (makers.has(traderId) ? sum + shares * (state.assets[assetId]?.price ?? 0) : sum),
    0,
  )
  const inStakes = getMoneyInStakes(state)
  const handles = getHandledMoney(dealmaker)
  const limit = Math.min(handles, getDealShare(dealmaker) * (total + inStakes))
  const used = inShares + inStakes
  const bold = getNature(dealmaker).bold ?? 0
  return {
    limit,
    used,
    free: Math.max(0, limit - used),
    handles,
    perDeal: limit * DEAL_PART * (1 + DEAL_PART_BOLD * bold),
  }
}

/** Whether it is a part of a company without a stock. */
export const isStake = ({ kind, isListed }: Pick<DealHeld, 'kind' | 'isListed'>): boolean => kind === 'early' && !isListed

const getMoneyInStakes = ({ deals }: Pick<GameState, 'deals'>): number =>
  deals.held.reduce((sum, deal) => (isStake(deal) ? sum + deal.paid : sum), 0)

/** A dealmaker gave their word, so nobody may sell this before the time is over. */
export const isPromised = (state: Pick<GameState, 'deals'>, { traderId, assetId }: { traderId: string; assetId: string }): boolean =>
  state.deals.held.some((deal) => deal.staffId === traderId && deal.subjectId === assetId)
