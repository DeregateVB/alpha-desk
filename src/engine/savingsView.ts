import type { WorldId } from '../data/tabs'
import type { AccountId, GameState } from '../types/game'
import { getCompanySpenders } from './companySpenders'
import { getFirmSpenders } from './firmSpenders'
import { FIRM_ID, getAccount } from './accounts'
import { getGoalProblem } from './actions'
import { getMainCompany } from './factory'
import { getInvestable } from './reserve'
import { getGoals, type GoalStatus } from './savings'
import type { RuleField } from './selectors'
import { isFeatureOn } from './switches'

/** Someone who may use money without asking, and the most they use at once now. */
export interface Spender {
  key: string
  name: string
  purpose: string
  atMost: number
}

interface SavingsWorld {
  getAccountId: (state: GameState) => AccountId | undefined
  /** `free` is the cash that nobody saves for. */
  getSpenders: (state: GameState, free: number) => Spender[]
  /** How fine the amount is that the player always keeps. */
  step: number
}

/** Whose list each world shows, and who else uses its money. */
const SAVINGS_WORLDS: Readonly<Record<WorldId, SavingsWorld>> = {
  firm: { getAccountId: () => FIRM_ID, getSpenders: getFirmSpenders, step: 100 },
  company: { getAccountId: (state) => getMainCompany(state)?.id, getSpenders: getCompanySpenders, step: 10_000 },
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
    /** False while traders still work with the money, because the firm cannot pay for it yet. */
    isHeld: boolean
  })[]
  cushion: RuleField
  /** The whole list and the cushion. */
  target: number
  kept: number
  /** What staff may still use. */
  free: number
  /** What each of them may use at once, at most. */
  spenders: Spender[]
}

export const getSavingsAccount = (state: GameState, world: WorldId): AccountId | null =>
  (isFeatureOn('savings') && SAVINGS_WORLDS[world].getAccountId(state)) || null

export function getSavingsView(state: GameState, world: WorldId): SavingsView | null {
  const account = getAccount(state, getSavingsAccount(state, world) ?? '')
  if (!account) return null
  const { target, kept, cash: free, cushion, heldGoals } = getInvestable(state, account)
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
        isHeld: heldGoals.includes(entry.goal.id),
      }
    }),
    cushion: { label: 'Always keep', value: Math.round(cushion), unit: 'money', min: 0, max: 1_000_000_000, step: SAVINGS_WORLDS[world].step },
    target,
    kept,
    free,
    spenders: SAVINGS_WORLDS[world].getSpenders(state, free),
  }
}
