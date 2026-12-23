import {
  RESCUE_FEE,
  RESCUE_LIMIT,
  RESCUE_LOAN,
  RESCUE_REPAY_FROM,
  RESCUE_REPAY_SHARE,
  TICKS_PER_DAY,
} from '../data/config'
import { EQUIPMENT_BY_ID } from '../data/equipment'
import type { AccountState, GameState } from '../types/game'
import { setAccount } from './accounts'
import { getOfficeRefund, getResaleValue } from './office'
import { getAccountWorth } from './worth'

/**
 * A loan that a broke trading firm can take once in a game. Nothing else knows
 * how it works. To take it out again, delete this file and what the compiler
 * then complains about. A loan in a save is dropped.
 */

/** What the firm still owes for the loan. */
export const getRescueDebt = (state: Pick<GameState, 'rescue'>): number => state.rescue?.owed ?? 0

export interface RescueOffer {
  /** Cash in hand after the overdue costs are settled. */
  cash: number
  /** Overdue costs that the loan settles. */
  settles: number
  owed: number
}

/**
 * Null while the firm has other ways to get money, or once it has had the loan.
 * Gear and the office count, because the player can turn them into cash.
 */
export function getRescueOffer(state: GameState): RescueOffer | null {
  const { firm } = state.accounts
  if (state.rescue) return null
  const gear = state.office.owned.reduce((sum, { itemId, level }) => {
    const item = EQUIPMENT_BY_ID.get(itemId)
    return sum + (item ? getResaleValue(item, level) : 0)
  }, 0)
  if (getAccountWorth(state, firm) + gear + getOfficeRefund(state) >= RESCUE_LIMIT) return null
  const settles = firm.upkeep.unpaid
  return { cash: RESCUE_LOAN, settles, owed: (RESCUE_LOAN + settles) * (1 + RESCUE_FEE) }
}

export function applyRescue(state: GameState, { cash, owed }: RescueOffer): GameState {
  const { firm } = state.accounts
  const paid: AccountState = {
    ...firm,
    cash: firm.cash + cash,
    upkeep: { ...firm.upkeep, unpaid: 0 },
  }
  return { ...setAccount(state, paid), rescue: { owed } }
}

/** Once per market day, a firm that is back on its feet pays part of the loan. */
export function repayRescue(state: GameState): GameState {
  const owed = getRescueDebt(state)
  if (owed <= 0 || state.tick % TICKS_PER_DAY !== 0) return state
  const { firm } = state.accounts
  const spare = getAccountWorth(state, firm) - RESCUE_REPAY_FROM
  const payment = Math.min(owed, Math.max(0, firm.cash), Math.max(0, spare * RESCUE_REPAY_SHARE))
  if (payment <= 0) return state
  return {
    ...setAccount(state, { ...firm, cash: firm.cash - payment }),
    rescue: { owed: owed - payment },
  }
}
