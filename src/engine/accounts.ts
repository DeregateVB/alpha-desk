import { STARTING_CASH } from '../data/config'
import type { AccountId, AccountState, AssetDefinition, GameState } from '../types/game'

/** Facts about the separate pots of money, and the only way to change one. */

export const FIRM_ID = 'firm'
export const FUND_ID = 'fund'

export function createAccount(id: AccountId, name: string, cash: number): AccountState {
  return {
    id,
    name,
    cash,
    holdings: {},
    accruedDividends: {},
    drip: {},
    sweepableDividends: 0,
    upkeep: { unpaid: 0, paidFromDividends: 0, paidFromCash: 0 },
    stats: { totalDividends: 0, totalFees: 0, realizedPnl: 0 },
  }
}

export const createFirmAccount = (): AccountState =>
  createAccount(FIRM_ID, 'Trading firm', STARTING_CASH)

/** Undefined for an unknown id, so that money can never land in the wrong pot. */
export function getAccount(state: GameState, id: AccountId): AccountState | undefined {
  return Object.hasOwn(state.accounts, id) ? state.accounts[id] : undefined
}

/** Replaces one existing account. */
export function setAccount(state: GameState, account: AccountState): GameState {
  return { ...state, accounts: { ...state.accounts, [account.id]: account } }
}

/** Cash and shares, less overdue costs. */
export const getAccountWorth = (
  state: Pick<GameState, 'assets'>,
  { cash, holdings, upkeep }: AccountState,
): number =>
  Object.entries(holdings).reduce(
    (sum, [id, { shares }]) => sum + shares * (state.assets[id]?.price ?? 0),
    cash - upkeep.unpaid,
  )

export const hasDrip = (account: AccountState, def: AssetDefinition): boolean =>
  account.drip[def.id] ?? def.dripEnabled
