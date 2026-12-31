import { TICKS_PER_DAY } from '../../data/config'
import type { GameState } from '../../types/game'
import { getRecruitHold } from '../recruits'
import type { ActionResult } from './shared'
import { fail, ok } from './shared'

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
