import { JOB_SETTINGS } from '../data/jobSettings'
import type { GameState, StaffMember } from '../types/game'
import { getAttention, getBacking, getBackingEffects, getCoachingOf, getDeskLeader, getDeskTraders } from './backing'
import { BACKING_REASONS } from './backingStage'
import { getTraderBudget } from './desk'
import { canDo } from './staffTasks'
import { isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/** Whom a desk leader backs, in words and numbers. Everything here only reads. */

/** Whom somebody gives their attention. For desk leaders and analysts. */
export interface AttentionView {
  /** The topic of the wiki about it. */
  termId: 'backing' | 'advice' | 'watching' | 'hrTime' | 'officeTime' | 'clientTime' | 'dealTime' | 'engineerTime'
  /** Parts of their attention: how many there are, and how many are free. */
  attention: number
  free: number
  /** All of it does nothing while they are away. */
  isAway: boolean
  /** Whoever gets most, first. */
  traders: BackedView[]
}

export interface BackedView {
  id: string
  name: string
  units: number
  /** Null for somebody who gets nothing. */
  reason: string | null
  /** Most they may invest now. Null where it is about something else. */
  limit: number | null
  /** Share of the gap to top skill that the help closes. */
  help: number | null
  /** Share of their orders that are checked. */
  checked?: number
  isAway: boolean
}

/** For the card of a leader. Null for everybody else, and while a better colleague leads. */
export function getLeaderView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'backTraders') || !isFeatureOn('deskLeaders')) return null
  const leader = getDeskLeader(state, member.accountId)
  if (leader && leader.id !== member.id) return null
  const traders = getDeskTraders(state, member.accountId)
    .map((trader): BackedView => {
      const backing = getBacking(state, trader)
      return {
        id: trader.id,
        name: trader.name,
        units: backing?.units ?? 0,
        reason: backing ? (BACKING_REASONS[backing.reason] ?? null) : null,
        limit: getTraderBudget(state, trader).limit,
        help: null,
        isAway: !isWorking(trader),
      }
    })
    .sort((a, b) => b.units - a.units || (b.limit ?? 0) - (a.limit ?? 0))
  const attention = getAttention(member)
  const given = traders.reduce((sum, { units }) => sum + units, 0)
  return { termId: 'backing', attention, free: Math.max(0, attention - given), isAway: !leader, traders }
}

export interface BackedByView {
  leader: string
  /** How much more they handle, and how much faster they learn. 0.2 = 20%. */
  book: number
  lessons: number
  reason: string | null
}

/** For the card of a trader. Null if nobody backs them now. */
export function getBackedByView(state: GameState, trader: StaffMember): BackedByView | null {
  const backing = getBacking(state, trader)
  const leader = backing && getDeskLeader(state, trader.accountId)
  if (!backing || !leader) return null
  return {
    leader: leader.name,
    book: getBackingEffects(state, trader).book - 1,
    lessons: getCoachingOf(state, trader) - 1,
    reason: BACKING_REASONS[backing.reason] ?? null,
  }
}

export interface SettingView {
  name: string
  value: number
  less: string
  more: string
  /** What the chosen side means. */
  description: string
}

/** The setting of somebody's job. Null for a job without one. */
export function getSettingView({ role, mandate }: Pick<StaffMember, 'role' | 'mandate'>): SettingView | null {
  const setting = JOB_SETTINGS.find((entry) => entry.role === role)
  if (!setting) return null
  const value = mandate.setting ?? 0
  const description =
    value === 0 ? 'They decide alone. Move it to either side if you want something else.' : (value > 0 ? setting.more : setting.less).description
  return { name: setting.name, value, less: setting.less.name, more: setting.more.name, description }
}
