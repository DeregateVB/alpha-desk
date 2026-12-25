import type { GameState, StaffMember } from '../types/game'
import { getDeskTraders } from './backing'
import type { AttentionView } from './backingView'
import { getRiskOfficer } from './riskOffice'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getCheckChance, getWatchAttention, getWatched } from './watching'
import { WATCH_REASONS } from './watchingStage'

/** Whom a risk officer watches, in words and numbers. Everything here only reads. */

/** For the card of a risk officer. Null for everybody else, and while a better colleague has the post. */
export function getWatchingView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'checkOrders') || !isFeatureOn('riskAttention')) return null
  const officer = getRiskOfficer(state, member.accountId)
  const parts = getWatched(state, member)
  if (!parts || (officer && officer.id !== member.id)) return null
  const attention = getWatchAttention(member)
  const traders = getDeskTraders(state, member.accountId)
    .map((trader) => {
      const part = parts[trader.id]
      return {
        id: trader.id,
        name: trader.name,
        units: part?.units ?? 0,
        reason: part ? (WATCH_REASONS[part.reason] ?? null) : null,
        limit: null,
        help: null,
        checked: part ? getCheckChance(state, member, trader.id) : 0,
        isAway: !isWorking(trader),
      }
    })
    .sort((a, b) => b.units - a.units)
  const given = traders.reduce((sum, { units }) => sum + units, 0)
  return { termId: 'watching', attention, free: Math.max(0, attention - given), isAway: !officer, traders }
}

export interface WatchedByView {
  officer: string
  /** Share of their orders that are checked. */
  checked: number
}

/** For the card of a trader. Null if no risk officer watches them. */
export function getWatchedByView(state: GameState, trader: StaffMember): WatchedByView | null {
  const officer = isFeatureOn('riskAttention') ? getRiskOfficer(state, trader.accountId) : undefined
  if (!officer || !getWatched(state, officer)?.[trader.id]) return null
  return { officer: officer.name, checked: getCheckChance(state, officer, trader.id) }
}
