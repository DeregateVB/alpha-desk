import { GOALS_REMEMBERED } from '../../data/config'
import { LIFE_GOALS_BY_ID } from '../../data/lifeGoals'
import type { LifeGoal, LifeGoalId, LifeGoalPlan, LifeGoalsState, StaffMember } from '../../types/game'
import { complete, isRecord, toNumber, toRecord } from './raw'

/** What people want from life. A goal that is gone from the game is dropped, and they look for another one. */

const isGoalId = (id: unknown): id is LifeGoalId => typeof id === 'string' && LIFE_GOALS_BY_ID.has(id)

function hydrateGoal(raw: unknown, tick: number): LifeGoal | null {
  const { goalId, about, aboutName, start, value, target, sinceTick, endsTick, why, support, asideTick } = toRecord(raw)
  if (!isGoalId(goalId)) return null
  return complete<LifeGoal>({
    goalId,
    about: typeof about === 'string' ? about : null,
    aboutName: typeof aboutName === 'string' ? aboutName : null,
    start: toNumber(start, 0),
    value: toNumber(value, 0),
    target: toNumber(target, 0),
    why: typeof why === 'string' ? why : '',
    sinceTick: Math.min(tick, toNumber(sinceTick, tick, 0)),
    endsTick: toNumber(endsTick, tick, 0),
    support: support === 'back' || support === 'aside' ? support : undefined,
    asideTick: support === 'aside' ? Math.min(tick, toNumber(asideTick, tick, 0)) : undefined,
  })
}

export function hydrateLifeGoals(raw: unknown, tick: number, fresh: LifeGoalsState, staff: readonly StaffMember[]): LifeGoalsState {
  const saved = toRecord(raw)
  const people = toRecord(saved.people)
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    people: Object.fromEntries(
      staff.flatMap(({ id }) => {
        if (!Object.hasOwn(people, id)) return []
        const { goal, nextTick, reached, mood, past } = toRecord(people[id])
        return [[id, complete<LifeGoalPlan>({
          goal: hydrateGoal(goal, tick),
          nextTick: toNumber(nextTick, tick, 0),
          reached: Math.floor(toNumber(reached, 0, 0)),
          mood: isRecord(mood) ? { amount: Math.min(1, Math.max(-1, toNumber(mood.amount, 0))), untilTick: toNumber(mood.untilTick, 0, 0) } : null,
          past: (Array.isArray(past) ? past : []).flatMap((entry) => {
            const { goalId, title, tick: at, isReached } = toRecord(entry)
            return isGoalId(goalId) && typeof title === 'string' ? [{ goalId, title, tick: Math.min(tick, toNumber(at, 0, 0)), isReached: isReached === true }] : []
          }).slice(0, GOALS_REMEMBERED),
        })]]
      }),
    ),
  }
}
