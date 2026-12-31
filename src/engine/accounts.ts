import { STARTING_CASH } from '../data/config'
import type { AccountId, AccountState, GameState } from '../types/game'
import { isFeatureOn } from './switches'

/** Facts about the separate pots of money, and the only way to change one. */

export const FIRM_ID = 'firm'
export const FUND_ID = 'fund'

const CLIENT_PREFIX = 'client-'
/** The account with the money of one client. Its trader is on loan from the firm. */
export const getClientAccountId = (jobId: number): AccountId => `${CLIENT_PREFIX}${jobId}`
export const isClientAccount = (id: AccountId): boolean => id.startsWith(CLIENT_PREFIX)
/** Investors carry the losses, and not the firm. */
export const isMoneyOfOthers = (id: AccountId): boolean => id === FUND_ID || isClientAccount(id)
/** Who pays the wages of the people who work for an account. */
export const getEmployer = (id: AccountId): AccountId => (isClientAccount(id) ? FIRM_ID : id)
/**
 * Whose analysts and programs help somebody who works for this account. Whoever is on loan to a
 * client still sits in the office. Only knowledge and time cross over, and never money.
 */
export const getHelpDesk = (id: AccountId): AccountId => (isFeatureOn('clientSupport') ? getEmployer(id) : id)

const TEAM_PREFIX = 'team-'
/** The account of an extra team. It is money of the firm that a chief works with. */
export const getTeamAccountId = (teamId: number): AccountId => `${TEAM_PREFIX}${teamId}`
export const isTeamAccount = (id: AccountId): boolean => id.startsWith(TEAM_PREFIX)
/** Everyone whom the player leads, and not the chief of an extra team. */
export const getMainStaff = <T extends { accountId: AccountId }>(staff: readonly T[]): T[] =>
  staff.filter(({ accountId }) => !isTeamAccount(accountId))

export function createAccount(id: AccountId, name: string, cash: number): AccountState {
  return {
    id,
    name,
    cash,
    reserve: { unit: 'percent', size: 0 },
    holdings: {},
    accruedDividends: {},
    reinvestsDividends: false,
    sweepableDividends: 0,
    upkeep: { unpaid: 0, paidFromDividends: 0, paidFromCash: 0 },
    stats: { totalDividends: 0, totalFees: 0, realizedPnl: 0 },
  }
}

export const createFirmAccount = (): AccountState =>
  createAccount(FIRM_ID, 'Trading firm', STARTING_CASH)

/** Undefined for an unknown id, so that money can never land in the wrong pot. */
export function getAccount(state: Pick<GameState, 'accounts'>, id: AccountId): AccountState | undefined {
  return Object.hasOwn(state.accounts, id) ? state.accounts[id] : undefined
}

/** Replaces one existing account. */
export function setAccount(state: GameState, account: AccountState): GameState {
  return { ...state, accounts: { ...state.accounts, [account.id]: account } }
}
