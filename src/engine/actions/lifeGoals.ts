import { GOAL_BACKS } from '../../data/config'
import type { GameState, GoalSupport } from '../../types/game'
import { countBacked, getLifeGoal } from '../lifeGoals'
import { isFeatureOn } from '../switches'
import { isManaged } from '../teams'
import { fail, OFF, ok, type ActionResult } from './shared'

/** What the player thinks of somebody's goal in life. Null leaves it to them. Nobody can be given a goal. */
export function supportGoal(state: GameState, staffId: string, support: GoalSupport | null): ActionResult {
  if (!isFeatureOn('lifeGoals')) return fail(OFF)
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  if (isManaged(state, member)) return fail(`${member.name} tells only their chief about it.`)
  const plan = state.lifeGoals.people[staffId]
  const goal = getLifeGoal(state, staffId)?.goal
  if (!plan || !goal) return fail(`${member.name} has no goal now.`)
  if ((goal.support ?? null) === support) return ok(state)
  if (support === 'back' && countBacked(state) >= GOAL_BACKS) return fail(`You can stand behind ${GOAL_BACKS} people at a time.`)
  const { support: _support, asideTick: _asideTick, ...rest } = goal
  const next = { ...rest, ...(support && { support }), ...(support === 'aside' && { asideTick: state.tick }) }
  return ok({ ...state, lifeGoals: { ...state.lifeGoals, people: { ...state.lifeGoals.people, [staffId]: { ...plan, goal: next } } } })
}
