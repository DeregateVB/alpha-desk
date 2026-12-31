import { TICKS_PER_DAY } from '../../data/config'
import { RECRUIT_AD } from '../../data/recruits'
import type { GameState, StaffRole } from '../../types/game'
import { canScoutFor, getAdPrice, getAdProblem, getPinLimit } from '../hiringPool'
import { getSearch } from '../hrTime'
import { getRecruitHold, replaceRecruits } from '../recruits'
import { isFeatureOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, OFF, ok, payFromFirm } from './shared'

/** The HR manager asks somebody who looks for a job to wait. They still take one place among those who do. */
export function holdRecruit(state: GameState, recruitId: string): ActionResult {
  const hold = getRecruitHold(state, recruitId)
  if (!hold) return fail('Nobody can ask this person to wait.')
  if (hold.problem) return fail(hold.problem)
  const pool = state.recruits.pool.map((recruit) =>
    recruit.person.id === recruitId ? { ...recruit, leavesTick: recruit.leavesTick + hold.days * TICKS_PER_DAY, isHeld: true as const } : recruit,
  )
  return ok({ ...state, recruits: { ...state.recruits, pool } })
}

/** Pays an ad: new people come at once, and everybody goes who is neither pinned nor waits. */
export function refreshRecruits(state: GameState): ActionResult {
  if (!isFeatureOn('hiringPool') || !isFeatureOn('recruits')) return fail(OFF)
  const problem = getAdProblem(state)
  if (problem) return fail(problem)
  const paid = payFromFirm(state, getAdPrice(state), 'Not enough cash for an ad.')
  if (!paid.ok) return paid
  const next = replaceRecruits(paid.state)
  return ok({ ...next, recruits: { ...next.recruits, nextRefreshTick: state.tick + Math.round(RECRUIT_AD.days * TICKS_PER_DAY) } })
}

/** Keeps somebody on the list when an ad runs, or no longer. They still take another job on time. */
export function pinRecruit(state: GameState, recruitId: string, isPinned: boolean): ActionResult {
  if (!isFeatureOn('hiringPool')) return fail(OFF)
  const { pool } = state.recruits
  const recruit = pool.find(({ person }) => person.id === recruitId)
  if (!recruit) return fail('Only recruits can be pinned. Everybody else is in no hurry.')
  if ((recruit.isPinned ?? false) === isPinned) return ok(state)
  const most = getPinLimit(state)
  if (isPinned && pool.filter((other) => other.isPinned).length >= most) return fail(`You can pin ${most} at a time.`)
  const change = ({ isPinned: _before, ...rest }: typeof recruit) => (isPinned ? { ...rest, isPinned: true as const } : rest)
  return ok({ ...state, recruits: { ...state.recruits, pool: pool.map((other) => (other === recruit ? change(other) : other)) } })
}

/** The HR manager looks for one job first, which takes a little longer. Null: whoever is good. */
export function scoutRecruits(state: GameState, role: StaffRole | null): ActionResult {
  if (!isFeatureOn('hiringPool')) return fail(OFF)
  const { scoutFor: _before, ...recruits } = state.recruits
  if (role === null) return ok({ ...state, recruits })
  if (!getSearch(state).manager) return fail('Only an HR manager can look for one job.')
  if (!canScoutFor(state, role)) return fail('Your firm has no use for that job now.')
  return ok({ ...state, recruits: { ...recruits, scoutFor: role } })
}
