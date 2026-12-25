import { RISK_CHECKED_SHARE, WATCH_HALF, WATCH_REVIEW_DAYS, WATCH_XP } from '../data/config'
import { WATCH_ATTENTION } from '../data/skillCurves'
import type { GameState, StaffMember } from '../types/game'
import { readCurve } from './curve'
import type { Parts } from './helping'
import { getPersonModifiers } from './person'
import { capChance } from './stacking'
import { findPostHolder, getEffectiveness } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * Whom a risk officer watches. They have a few parts of attention, more with their level,
 * and give each part to a trader (`watchingStage.ts` decides). The more parts, the more of
 * the trader's orders are checked before they go out, and the more the trader learns from
 * what was refused. Whoever gets none is trusted.
 *
 * With the feature off, a fixed share of all orders is checked, as in earlier versions.
 */

/** Into how many parts they divide their attention. */
export const getWatchAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(WATCH_ATTENTION, level))

/** How long until they think again about whom they watch. */
export const getWatchReviewDays = (officer: StaffMember): number =>
  Math.max(1, Math.round(WATCH_REVIEW_DAYS / getPersonModifiers(officer).reviewMult))

/** The share of a trader's orders that somebody with so many parts of it gets to look at. */
export const getCheckedShare = (officer: StaffMember, units: number): number =>
  capChance((units / (units + WATCH_HALF)) * getPersonModifiers(officer).watchMult)

export const getWatched = (state: GameState, officer: StaffMember): Parts | undefined =>
  Object.hasOwn(state.attention.people, officer.id) ? state.attention.people[officer.id]?.parts : undefined

/** The chance that an order of this trader is checked. An officer who has not looked around yet checks everyone alike. */
export function getCheckChance(state: GameState, officer: StaffMember, traderId: string | undefined): number {
  const parts = isFeatureOn('riskAttention') && traderId !== undefined ? getWatched(state, officer) : undefined
  return parts && traderId !== undefined ? getCheckedShare(officer, parts[traderId]?.units ?? 0) : RISK_CHECKED_SHARE
}

/** How much faster a trader learns when somebody explains what was wrong. */
export const getWatchLesson = (officer: StaffMember, units: number): number =>
  WATCH_XP * getEffectiveness(officer) * getPersonModifiers(officer).coachingMult * (units / (units + 1))

/** What the XP of a trader is multiplied by. */
export function getWatchLessons(state: GameState, trader: StaffMember): number {
  if (!isFeatureOn('riskAttention') || !canDo(trader, 'trade')) return 1
  const officer = findPostHolder(state, 'limitRisk', [trader.accountId])
  const units = officer ? (getWatched(state, officer)?.[trader.id]?.units ?? 0) : 0
  return officer && units > 0 ? 1 + getWatchLesson(officer, units) : 1
}
