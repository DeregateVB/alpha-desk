import {
  GOAL_AGAIN,
  GOAL_FORGET_DAYS,
  GOAL_GROWTH,
  GOAL_MOOD,
  GOAL_PAUSE_DAYS,
  GOAL_TASTE,
  GOALS_REMEMBERED,
  MAX_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import { LIFE_GOALS } from '../data/lifeGoals'
import type { DeskTrade, GameState, JournalKind, LifeGoal, LifeGoalPlan, StaffMember } from '../types/game'
import { decide, type Option } from './decision'
import { record } from './journal'
import { bringsPoint, getLifeGoal } from './lifeGoals'
import { LIFE_GOAL_KINDS, type Seeker } from './lifeGoalKinds'
import { createRolls } from './rng'
import { getEffectiveness } from './staffMember'
import { canDo } from './staffTasks'
import { onlyOn } from './switches'
import { isManaged } from './teams'

/**
 * What people want from life, once per market day. Traders and the chiefs of extra teams pick a
 * goal by themselves with `decide`, work towards it, and reach it or give up.
 */

const NEW_PLAN: LifeGoalPlan = { goal: null, nextTick: 0, reached: 0, mood: null, past: [] }

const findTeam = (state: GameState, { id }: StaffMember) => state.teams.list.find(({ chiefId }) => chiefId === id)

/** Another job that wants something is one more line here. */
function getWho(state: GameState, member: StaffMember): 'trader' | 'chief' | null {
  if (findTeam(state, member)) return 'chief'
  return canDo(member, 'trade') ? 'trader' : null
}

const getSeeker = (state: GameState, member: StaffMember, { reached }: LifeGoalPlan): Seeker => ({
  state,
  member,
  team: findTeam(state, member),
  growth: 1 + GOAL_GROWTH * reached,
})

const setPlan = (state: GameState, id: string, plan: LifeGoalPlan): GameState => ({
  ...state,
  lifeGoals: { ...state.lifeGoals, people: { ...state.lifeGoals.people, [id]: plan } },
})

/** Only what the player follows. People of an extra team tell their chief. */
const announce = (state: GameState, member: StaffMember, kind: JournalKind, text: string): GameState =>
  isManaged(state, member) ? state : record(state, { kind, subjectId: member.id, label: `${member.name}: ${text}` })

function choose(state: GameState, member: StaffMember, plan: LifeGoalPlan): GameState {
  const who = getWho(state, member)
  const seeker = getSeeker(state, member, plan)
  const last = plan.past[0]?.goalId
  const options = onlyOn('lifeGoal', LIFE_GOALS).flatMap((definition): Option<LifeGoal>[] => {
    if (definition.who !== who) return []
    const { id: goalId } = definition
    const wanted = LIFE_GOAL_KINDS[goalId].find(seeker)
    if (!wanted) return []
    const { suits, days = definition.patience, ...rest } = wanted
    const goal: LifeGoal = { goalId, ...rest, sinceTick: state.tick, endsTick: state.tick + Math.round(days) * TICKS_PER_DAY }
    const taste = createRolls(`goal-${member.id}-${goalId}`)()
    return [{ choice: goal, value: suits + GOAL_TASTE * taste - (goalId === last ? GOAL_AGAIN : 0), scale: 0.5, isKnown: true }]
  })
  const { rngState, picked } = decide(state.lifeGoals.rngState, options, getEffectiveness(member) * MAX_SKILL)
  const next = { ...state, lifeGoals: { ...state.lifeGoals, rngState } }
  if (!picked) return setPlan(next, member.id, { ...plan, nextTick: state.tick + GOAL_PAUSE_DAYS * TICKS_PER_DAY })
  const goal = picked.choice
  const begun = LIFE_GOAL_KINDS[goal.goalId].begin?.(next, member, goal) ?? next
  return announce(setPlan(begun, member.id, { ...plan, goal }), member, 'goalSet', getTitle(goal))
}

const TITLES = new Map(LIFE_GOALS.map(({ id, title }) => [id, title]))
const getTitle = (goal: LifeGoal): string => TITLES.get(goal.goalId)?.(goal) ?? ''

type Ending = 'reached' | 'failed' | 'gone'

function end(state: GameState, member: StaffMember, plan: LifeGoalPlan, goal: LifeGoal, ending: Ending): GameState {
  const nextTick = state.tick + GOAL_PAUSE_DAYS * TICKS_PER_DAY
  const isReached = ending === 'reached'
  const reached = plan.reached + (isReached ? 1 : 0)
  const title = getTitle(goal)
  const next = setPlan(state, member.id, {
    goal: null,
    nextTick,
    reached,
    mood: ending === 'gone' ? null : { amount: GOAL_MOOD[ending], untilTick: nextTick },
    past: [{ goalId: goal.goalId, title, tick: state.tick, isReached }, ...plan.past].slice(0, GOALS_REMEMBERED),
  })
  if (!isReached) return ending === 'gone' ? next : announce(next, member, 'goalMissed', title)
  const finished = LIFE_GOAL_KINDS[goal.goalId].finish?.(next, member, goal) ?? next
  if (!bringsPoint(reached)) return announce(finished, member, 'goalReached', title)
  const staff = finished.staff.map((m) => (m.id === member.id ? { ...m, giftedPoints: (m.giftedPoints ?? 0) + 1 } : m))
  return announce({ ...finished, staff }, member, 'goalReached', `${title}. That brings a skill point`)
}

function follow(state: GameState, member: StaffMember, plan: LifeGoalPlan, sales: readonly DeskTrade[]): GameState {
  const { goal } = plan
  if (!goal) return plan.nextTick <= state.tick ? choose(state, member, plan) : state
  // Somebody else has another job now, or the goal is switched off.
  const current = getLifeGoal(state, member.id)
  if (!current || current.definition.who !== getWho(state, member)) return end(state, member, plan, goal, 'gone')
  const standing = LIFE_GOAL_KINDS[goal.goalId].look(getSeeker(state, member, plan), goal, sales)
  if (standing.isGone) return end(state, member, plan, goal, 'gone')
  // Set aside, it goes no further, and after a while they forget it.
  if (goal.support === 'aside') return state.tick >= (goal.asideTick ?? state.tick) + GOAL_FORGET_DAYS * TICKS_PER_DAY ? end(state, member, plan, goal, 'gone') : state
  const { value, isReached = goal.goalId !== 'rival' && value >= goal.target } = standing
  if (isReached) return end(state, member, plan, { ...goal, value }, 'reached')
  if (state.tick >= goal.endsTick) return end(state, member, plan, goal, 'failed')
  return value === goal.value ? state : setPlan(state, member.id, { ...plan, goal: { ...goal, value } })
}

/** Once per market day. */
export function runLifeGoals(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const people = state.staff.filter((member) => getWho(state, member) !== null)
  // Goals belong to people who work here.
  const known = new Set(people.map(({ id }) => id))
  const kept = Object.entries(state.lifeGoals.people).filter(([id]) => known.has(id))
  let next: GameState = kept.length === Object.keys(state.lifeGoals.people).length
    ? state
    : { ...state, lifeGoals: { ...state.lifeGoals, people: Object.fromEntries(kept) } }
  if (people.length === 0) return next
  const sales = new Map<string, DeskTrade[]>()
  for (const trade of state.desk.trades) {
    // The newest come first.
    if (trade.tick <= state.tick - TICKS_PER_DAY) break
    if (trade.profit !== null && !trade.option) sales.set(trade.traderId, [trade, ...(sales.get(trade.traderId) ?? [])])
  }
  for (const { id } of people) {
    const member = next.staff.find((m) => m.id === id)
    const plan = next.lifeGoals.people[id]
    if (!plan) next = setPlan(next, id, { ...NEW_PLAN, nextTick: state.tick + getFirstDay(id) * TICKS_PER_DAY })
    else if (member) next = follow(next, member, plan, sales.get(id) ?? [])
  }
  return next
}

/** Newcomers look around first, and not all of them equally long. */
const getFirstDay = (id: string): number => Math.round(GOAL_PAUSE_DAYS * createRolls(`first-goal-${id}`)())
