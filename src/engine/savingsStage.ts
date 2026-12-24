import { TICKS_PER_DAY } from '../data/config'
import type { GameState } from '../types/game'
import { buyGoal } from './actions'
import { getAccount } from './accounts'
import { getInvestable } from './reserve'
import { getGoals, getSavings, readGoal } from './savings'

/**
 * Once per market day: what is done or no longer possible leaves the lists, and what the
 * player ticked is bought as soon as the money for it and everything above it is there.
 */
export function runSavings(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 ) return state
  let next = state
  for (const accountId of Object.keys(state.savings)) {
    const account = getAccount(state, accountId)
    if (!account) {
      const { [accountId]: _closed, ...savings } = next.savings
      next = { ...next, savings }
      continue
    }
    const { goals } = getSavings(next, accountId)
    const left = goals.filter((goal) => readGoal(state, accountId, goal))
    if (left.length < goals.length) {
      next = { ...next, savings: { ...next.savings, [accountId]: { goals: left } } }
    }
    const { cushion } = getInvestable(next, account)
    const ready = getGoals(next, accountId, account.cash - cushion).filter(
      ({ goal, saved, cost }) => goal.isAutomatic && saved >= cost,
    )
    // One per day, because each purchase changes what the others cost.
    for (const { goal } of ready) {
      const bought = buyGoal(next, accountId, goal.id)
      if (!bought.ok) continue
      next = bought.state
      break
    }
  }
  return next
}
