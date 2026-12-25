import { GOAL_BACKS, GOAL_FORGET_DAYS, TICKS_PER_DAY } from '../data/config'
import type { LifeGoalDefinition } from '../data/lifeGoals'
import type { GameState, GoalSupport, StaffMember } from '../types/game'
import { bringsPoint, countBacked, getLifeGoal } from './lifeGoals'
import { isFeatureOn } from './switches'

export interface LifeGoalView {
  /** Null while they think about what they want next. */
  now: {
    title: string
    short: string
    why: string
    effect: string
    /** 0 to 1. */
    share: number
    value: number
    /** Null for a race, where only the lead at the end counts. */
    target: number | null
    unit: LifeGoalDefinition['unit']
    daysLeft: number
    support: GoalSupport | null
    /** Why the player cannot stand behind it now, or null. */
    backProblem: string | null
    /** If it is set aside: when they forget it. */
    forgetDays: number | null
  } | null
  reached: number
  /** How many more until the next skill point. */
  toPoint: number
  past: { key: string; title: string; daysAgo: number; isReached: boolean }[]
}

/** Where they stand between the start and the goal. A race is over when its time is. */
function getProgress(state: GameState, { goal }: NonNullable<ReturnType<typeof getLifeGoal>>): number {
  const { goalId, value, target, start, sinceTick, endsTick } = goal
  const from = goalId === 'mentor' || goalId === 'record' ? Math.min(start, value) : 0
  const share = goalId === 'rival' ? (state.tick - sinceTick) / (endsTick - sinceTick) : (value - from) / (target - from)
  return Number.isFinite(share) ? Math.min(1, Math.max(0, share)) : 0
}

function countToPoint(reached: number): number {
  let next = reached + 1
  while (!bringsPoint(next)) next++
  return next - reached
}

/** Null for people without goals, and before their first look around. */
export function getLifeGoalView(state: GameState, member: StaffMember): LifeGoalView | null {
  const plan = isFeatureOn('lifeGoals') ? state.lifeGoals.people[member.id] : undefined
  if (!plan) return null
  const current = getLifeGoal(state, member.id)
  const toDays = (tick: number) => Math.max(0, (tick - state.tick) / TICKS_PER_DAY)
  return {
    now: current && {
      title: current.definition.title(current.goal),
      short: current.definition.short(current.goal),
      why: current.goal.why,
      effect: current.definition.effect,
      share: getProgress(state, current),
      value: current.goal.value,
      target: current.goal.goalId === 'rival' ? null : current.goal.target,
      unit: current.definition.unit,
      daysLeft: toDays(current.goal.endsTick),
      support: current.goal.support ?? null,
      backProblem: current.goal.support !== 'back' && countBacked(state) >= GOAL_BACKS ? `You can stand behind ${GOAL_BACKS} people at a time.` : null,
      forgetDays: current.goal.asideTick === undefined ? null : toDays(current.goal.asideTick + GOAL_FORGET_DAYS * TICKS_PER_DAY),
    },
    reached: plan.reached,
    toPoint: countToPoint(plan.reached),
    past: plan.past.map(({ title, tick, isReached }) => ({ key: `${tick}:${title}`, title, daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY), isReached })),
  }
}
