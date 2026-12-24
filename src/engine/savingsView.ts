import type { WorldId } from '../data/tabs'
import type { AccountId, GameState } from '../types/game'
import { getCompanySpenders, type Spender } from './companySpenders'
import { getAccount } from './accounts'
import { getGoalProblem } from './actions'
import { getMainCompany } from './factory'
import { getInvestable } from './reserve'
import { getGoals, type GoalStatus } from './savings'
import type { RuleField } from './selectors'
import { isFeatureOn } from './switches'

/** Whose list each world shows. Null: this world has none yet. */
const LISTS: Readonly<Record<WorldId, ((state: GameState) => AccountId | undefined) | null>> = {
  firm: null,
  company: (state) => getMainCompany(state)?.id,
}

/** Who may spend money of each world without asking. */
const SPENDERS: Readonly<Record<WorldId, ((state: GameState) => Spender[]) | null>> = {
  firm: null,
  company: getCompanySpenders,
}

export interface SavingsView {
  accountId: AccountId
  goals: (GoalStatus & {
    isFirst: boolean
    isLast: boolean
    /** The player can pay it now, if need be with money that is meant for something else. */
    canBuy: boolean
    /** Why it has to wait although the money is there, or null. */
    problem: string | null
  })[]
  cushion: RuleField
  /** The whole list and the cushion. */
  target: number
  kept: number
  /** What staff may still use. */
  free: number
  /** What each of them may use at once, at most. */
  spenders: (Spender & { atMost: number })[]
}

export const getSavingsAccount = (state: GameState, world: WorldId): AccountId | null =>
  (isFeatureOn('savings') && LISTS[world]?.(state)) || null

export function getSavingsView(state: GameState, world: WorldId): SavingsView | null {
  const account = getAccount(state, getSavingsAccount(state, world) ?? '')
  if (!account) return null
  const { target, kept, cash: free, cushion } = getInvestable(state, account)
  const goals = getGoals(state, account.id, account.cash - cushion)
  return {
    accountId: account.id,
    goals: goals.map((entry, i) => {
      const isPaid = account.cash >= entry.cost
      const problem = isPaid ? getGoalProblem(state, account.id, entry.goal) : null
      return {
        ...entry,
        isFirst: i === 0,
        isLast: i === goals.length - 1,
        canBuy: isPaid && problem === null,
        problem,
      }
    }),
    cushion: { label: 'Always keep', value: Math.round(cushion), unit: 'money', min: 0, max: 1_000_000_000, step: 10_000 },
    target,
    kept,
    free,
    spenders: (SPENDERS[world]?.(state) ?? []).map((spender) => ({ ...spender, atMost: spender.share * free })),
  }
}
