import { GOAL_BACKED, GOAL_MOOD } from '../data/config'
import { LIFE_GOALS_BY_ID, type LifeGoalDefinition } from '../data/lifeGoals'
import type { GameState, LifeGoal, LifeGoalId, LifeGoalPlan, LifeGoalsState, StaffAssignment, StaffMember } from '../types/game'
import { addLeanings, type LeaningId, type Leanings } from './decision'
import { getMarket } from './listings'
import { getNature } from './person'
import { isOn } from './switches'

/**
 * Goals in life: what a goal does to the decisions of a person. Everything that decides asks
 * here and knows no single goal. `lifeGoalStage.ts` hands them out and follows them.
 */

export const createLifeGoals = (seed: number): LifeGoalsState => ({ rngState: (seed ^ 0x2f6e2b1d) >>> 0, people: {} })

const isUsed = (goalId: string): boolean => isOn('feature', 'lifeGoals') && isOn('lifeGoal', goalId)

export interface CurrentGoal {
  goal: LifeGoal
  definition: LifeGoalDefinition
}

/** What someone wants now. Null while it is switched off or gone from the game. */
export function getLifeGoal({ lifeGoals }: Pick<GameState, 'lifeGoals'>, staffId: string): CurrentGoal | null {
  const goal = lifeGoals.people[staffId]?.goal
  const definition = goal && LIFE_GOALS_BY_ID.get(goal.goalId)
  return goal && definition && isUsed(goal.goalId) ? { goal, definition } : null
}

/** Set aside, it pulls at nobody. */
const getStrength = ({ support }: LifeGoal): number => (support === 'aside' ? 0 : support === 'back' ? GOAL_BACKED : 1)

export function getGoalLeanings(state: Pick<GameState, 'lifeGoals'>, staffId: string): Leanings {
  const current = getLifeGoal(state, staffId)
  if (!current?.definition.leanings) return {}
  const strength = getStrength(current.goal)
  return Object.fromEntries(Object.entries(current.definition.leanings).map(([id, amount]) => [id, amount * strength]))
}

/** What a stock did to them pulls at everybody. How much is in the option (`memories.ts`). */
const MEMORY: Leanings = { memory: 1 }

/** Everything that pulls at someone at work: their nature, what they want from life and what they remember. */
export const getDrive = (state: Pick<GameState, 'lifeGoals'>, member: StaffMember): Leanings =>
  addLeanings(getNature(member), getGoalLeanings(state, member.id), MEMORY)

/** The goal that made the difference if a leaning decided something. Undefined if it was their nature. */
export function findDecidingGoal(state: Pick<GameState, 'lifeGoals'>, member: StaffMember, leaning: LeaningId): LifeGoalId | undefined {
  const wanted = getGoalLeanings(state, member.id)[leaning] ?? 0
  return Math.abs(wanted) > Math.abs(getNature(member)[leaning] ?? 0) ? getLifeGoal(state, member.id)?.goal.goalId : undefined
}

/** Added to the burnout at which they take a break. */
export function getExtraWork(state: Pick<GameState, 'lifeGoals'>, staffId: string): number {
  const current = getLifeGoal(state, staffId)
  return current ? (current.definition.worksLonger ?? 0) * getStrength(current.goal) : 0
}

/** 1 if an assignment is all about the industry of someone's dreams. */
export function getDreamMatch(state: GameState, staffId: string, assignment: StaffAssignment): number {
  const current = getLifeGoal(state, staffId)
  if (!current?.definition.leanings?.dream) return 0
  if (assignment.scope === 'sector') return assignment.sector === current.goal.about ? 1 : 0
  // A single stock teaches only half as much.
  return assignment.scope === 'ticker' && getMarket(state).byId.get(assignment.assetId)?.sector === current.goal.about ? 0.5 : 0
}

/** What goals add to the morale that someone settles at. */
export function getGoalMood(state: Pick<GameState, 'lifeGoals' | 'tick'>, staffId: string): number {
  const plan: LifeGoalPlan | undefined = isOn('feature', 'lifeGoals') ? state.lifeGoals.people[staffId] : undefined
  if (!plan) return 0
  const support = getLifeGoal(state, staffId)?.goal.support
  return (support ? GOAL_MOOD[support] : 0) + (plan.mood && plan.mood.untilTick > state.tick ? plan.mood.amount : 0)
}

/** How many people the player stands behind now. */
export const countBacked = (state: Pick<GameState, 'lifeGoals'>): number =>
  Object.keys(state.lifeGoals.people).filter((id) => getLifeGoal(state, id)?.goal.support === 'back').length

/** With 1, 3, 6, 10 and so on goals reached, somebody has learned something about themselves. */
export function bringsPoint(reached: number): boolean {
  let sum = 0
  for (let step = 1; sum < reached; step++) sum += step
  return reached > 0 && sum === reached
}
