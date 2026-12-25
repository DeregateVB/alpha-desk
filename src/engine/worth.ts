import type { AccountState, GameState } from '../types/game'
import { isTeamAccount } from './accounts'
import { getStakesWorth } from './stakes'

/** What an account has. Not in `accounts.ts`, which must not need any other system. */

/** Cash, shares and stakes, less overdue costs. */
export const getAccountWorth = (
  state: Pick<GameState, 'assets' | 'companies' | 'goods' | 'listings' | 'stakes'>,
  { id: accountId, cash, holdings, upkeep }: AccountState,
): number =>
  Object.entries(holdings).reduce(
    (sum, [id, { shares }]) => sum + shares * (state.assets[id]?.price ?? 0),
    cash + getStakesWorth(state, accountId) - upkeep.unpaid,
  )

/** The trading firm together with the money of its extra teams. */
export const getFirmWorth = (
  state: Pick<GameState, 'accounts' | 'assets' | 'companies' | 'goods' | 'listings' | 'stakes'>,
): number =>
  Object.values(state.accounts).reduce(
    (sum, account) => (isTeamAccount(account.id) ? sum + getAccountWorth(state, account) : sum),
    getAccountWorth(state, state.accounts.firm),
  )
