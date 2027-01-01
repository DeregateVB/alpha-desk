import type { AccountState, GameState } from '../types/game'
import { isTeamAccount } from './accounts'
import { getDeliveriesWorth } from './deliveryWorth'
import { getOptionsWorth } from './options'
import { getStakesWorth } from './stakes'

/** What an account has. Not in `accounts.ts`, which must not need any other system. */

/** Cash, shares, stakes, calls and puts, deposits for raw materials, less overdue costs. */
export const getAccountWorth = (
  state: Pick<GameState, 'assets' | 'companies' | 'goods' | 'listings' | 'stakes' | 'options' | 'deliveries' | 'tick'>,
  { id: accountId, cash, holdings, upkeep }: AccountState,
): number =>
  Object.entries(holdings).reduce(
    (sum, [id, { shares }]) => sum + shares * (state.assets[id]?.price ?? 0),
    cash + getStakesWorth(state, accountId) + getOptionsWorth(state, accountId) + getDeliveriesWorth(state, accountId) - upkeep.unpaid,
  )

/** The trading firm together with the money of its extra teams. */
export const getFirmWorth = (
  state: Pick<GameState, 'accounts' | 'assets' | 'companies' | 'goods' | 'listings' | 'stakes' | 'options' | 'deliveries' | 'tick'>,
): number =>
  Object.values(state.accounts).reduce(
    (sum, account) => (isTeamAccount(account.id) ? sum + getAccountWorth(state, account) : sum),
    getAccountWorth(state, state.accounts.firm),
  )
