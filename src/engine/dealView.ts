import { TICKS_PER_DAY } from '../data/config'
import type { DealHeld, GameState, StaffMember } from '../types/game'
import { FIRM_ID, getAccount } from './accounts'
import type { AttentionView, BackedView } from './backingView'
import { getDealAttention, getDealmaker, getDealParts, getDealShare, getTalkId, isStake, SEARCHES } from './deals'
import { DEAL_REASONS, SEARCH_REASONS } from './dealStage'
import { getInvestable } from './reserve'
import { getSeller } from './sellers'
import { findStake, getStakeWorth } from './stakes'
import { canDo } from './staffTasks'
import { isWorking } from './staffMember'

/** What a dealmaker does, in words and numbers. Everything here only reads. */

const SEARCH_NAMES = { block: 'Looking for blocks of shares', early: 'Looking for companies without a stock' } as const

/** For the card of a dealmaker. Null for everybody else, and while a better colleague has the post. */
export function getDealTimeView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'makeDeals') || getDealmaker(state)?.id !== member.id) return null
  const parts = getDealParts(state, member)
  const attention = getDealAttention(member)
  const toView = (id: string, name: string, more: string | null = null, reasons = DEAL_REASONS): BackedView[] => {
    const part = parts[id]
    if (!part) return []
    return [{ id, name, units: part.units, reason: [more, reasons[part.reason]].filter(Boolean).join('. ') || null, limit: null, help: null, isAway: false }]
  }
  const given = Object.values(parts).reduce((sum, { units }) => sum + units, 0)
  return {
    termId: 'dealTime',
    attention,
    free: Math.max(0, attention - given),
    isAway: !isWorking(member),
    traders: [
      ...state.deals.talks.flatMap(({ id, name, haggled }) => toView(getTalkId(id), name, haggled >= 0.005 ? `${Math.round(haggled * 100)}% more off so far` : null)),
      ...toView(SEARCHES.block, SEARCH_NAMES.block, null, SEARCH_REASONS),
      ...toView(SEARCHES.early, SEARCH_NAMES.early, null, SEARCH_REASONS),
    ].sort((a, b) => b.units - a.units),
  }
}

export interface DealView {
  id: string
  name: string
  isEarly: boolean
  /** Why they sell. */
  seller: string
  /** Below the usual price, with all that the dealmaker got out of them. */
  discount: number
  daysLeft: number
  /** Null while they only talk. */
  bought: { paid: number; worth: number } | null
}

export interface DealsView {
  dealmaker: { id: string; name: string; isAway: boolean } | null
  money: { sharePercent: number; limit: number; used: number; handles: number } | null
  deals: DealView[]
  results: { key: string; name: string; daysAgo: number; paid: number; profit: number }[]
  done: number
  earned: number
}

export function getDealsView(state: GameState): DealsView {
  const { talks, held, results, done, earned } = state.deals
  const dealmaker = getDealmaker(state)
  const account = getAccount(state, FIRM_ID)
  const purse = account && getInvestable(state, account).purse
  const getWorth = (held: DealHeld): number => {
    const { subjectId, staffId } = held
    if (isStake(held)) {
      const stake = findStake(state, subjectId, FIRM_ID)
      return stake ? getStakeWorth(state, stake) : 0
    }
    const position = state.desk.positions.find((p) => p.traderId === staffId && p.assetId === subjectId)
    return (position?.shares ?? 0) * (state.assets[subjectId]?.price ?? 0)
  }
  const daysTo = (tick: number) => Math.max(0, (tick - state.tick) / TICKS_PER_DAY)
  return {
    dealmaker: dealmaker ? { id: dealmaker.id, name: dealmaker.name, isAway: !isWorking(dealmaker) } : null,
    money: dealmaker && purse ? { sharePercent: Math.round(getDealShare(dealmaker) * 100), limit: purse.limit, used: purse.used, handles: purse.handles } : null,
    deals: [
      ...talks.map((talk): DealView => ({
        id: getTalkId(talk.id),
        name: talk.name,
        isEarly: talk.kind === 'early',
        seller: getSeller(talk.sellerId)?.text ?? 'Wants to sell',
        discount: talk.discount + talk.haggled,
        daysLeft: daysTo(talk.endsTick),
        bought: null,
      })),
      ...held.map((deal): DealView => ({
        id: getTalkId(deal.id),
        name: deal.name,
        isEarly: isStake(deal),
        seller: deal.isListed ? 'Is on the stock market now' : (getSeller(deal.sellerId)?.text ?? 'Wanted to sell'),
        discount: deal.discount,
        daysLeft: daysTo(deal.untilTick),
        bought: { paid: deal.paid, worth: getWorth(deal) },
      })),
    ],
    results: results.map((result, i) => ({ key: `${result.tick}-${result.name}-${i}`, name: result.name, daysAgo: (state.tick - result.tick) / TICKS_PER_DAY, paid: result.paid, profit: result.profit })),
    done,
    earned,
  }
}
