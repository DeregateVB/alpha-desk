import type { AccountId, GameState, SavingsGoal, SavingsPlan } from '../types/game'
import { COMPANY_GOALS } from './companyGoals'
import { FIRM_GOALS } from './firmGoals'
import type { GoalKindDefinition } from './goalKinds'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * What the player saves for. One list per account, so no world is special. `reserve.ts`
 * keeps the money for all of it away from whoever buys on their own.
 *
 * What can be on a list is an entry in `GOAL_KINDS`, and how it is bought is one in
 * `GOAL_ACTIONS` in `actions/savings.ts`. Prices are never saved, because they change every day.
 */

export const GOAL_KINDS = { ...FIRM_GOALS, ...COMPANY_GOALS } satisfies Record<string, GoalKindDefinition>

export type GoalKindId = keyof typeof GOAL_KINDS

export const isGoalKind = (id: string): id is GoalKindId => Object.hasOwn(GOAL_KINDS, id)

const getGoalKind = (id: string): GoalKindDefinition | null => (isGoalKind(id) ? GOAL_KINDS[id] : null)

const EMPTY: SavingsPlan = { goals: [] }

export const getSavings = (state: GameState, accountId: AccountId): SavingsPlan =>
  (Object.hasOwn(state.savings, accountId) ? state.savings[accountId] : undefined) ?? EMPTY

export const isSameGoal = (a: Pick<SavingsGoal, 'kind' | 'args'>, b: Pick<SavingsGoal, 'kind' | 'args'>): boolean =>
  a.kind === b.kind && a.args.length === b.args.length && a.args.every((arg, i) => arg === b.args[i])

export interface GoalStatus {
  goal: SavingsGoal
  label: string
  /** Today's price. */
  cost: number
  /** What is there for it, once everything above it has its money. */
  saved: number
}

/** What a goal is and costs now. Null once it is done or no longer possible. */
export function readGoal(state: GameState, accountId: AccountId, goal: Pick<SavingsGoal, 'kind' | 'args'>) {
  const found = getGoalKind(goal.kind)?.read(state, accountId, goal.args) ?? null
  return found && Number.isFinite(found.cost) && found.cost > 0 ? found : null
}

/** Everything on the list that can still be bought, in order. `cash` is without the cushion. */
export function getGoals(state: GameState, accountId: AccountId, cash = 0): GoalStatus[] {
  if (!isFeatureOn('savings')) return []
  let left = Math.max(0, cash)
  return getSavings(state, accountId).goals.flatMap((goal) => {
    const found = readGoal(state, accountId, goal)
    if (!found) return []
    const saved = Math.min(left, found.cost)
    left -= saved
    return [{ goal, ...found, saved }]
  })
}

/**
 * What of the list is kept away from staff now. Traders earn the money for it with the money that
 * is there, so theirs only waits once cash and shares together can pay for a thing. Otherwise an
 * office that costs more than a new firm has would stop all trades, and with them the saving.
 */
export function getHeldGoals(state: GameState, accountId: AccountId, wealth: number): GoalStatus[] {
  const goals = getGoals(state, accountId)
  if (goals.length === 0 || !state.staff.some((person) => person.accountId === accountId && canDo(person, 'trade'))) return goals
  let left = wealth
  return goals.filter(({ cost }) => {
    if (cost > left) return false
    left -= cost
    return true
  })
}

/** What everything on the list costs today. */
export const getSavingsTotal = (state: GameState, accountId: AccountId): number =>
  getGoals(state, accountId).reduce((sum, { cost }) => sum + cost, 0)
