import type { AccountId, AccountState, GameModifiers, GameState } from '../types/game'
import { FIRM_ID, getEmployer } from './accounts'
import { getAllEyeCosts } from './eyes'
import { getCleaningCosts } from './housekeeping'
import { getRent } from './officeTime'
import { getInstalledLevels, getOfficeTier } from './office'
import { getSalary } from './person'
import { getTeamRent } from './teams'

/** Running costs per minute at 1x. */
export interface UpkeepBreakdown {
  salaries: number
  rent: number
  /** Installed equipment only. */
  equipment: number
  cleaning: number
  /** Pictures from above. */
  pictures: number
  total: number
}

/** What one account pays. The office and its gear belong to the trading firm. */
export function getUpkeepBreakdown(
  state: GameState,
  accountId: AccountId = FIRM_ID,
): UpkeepBreakdown {
  const isFirm = accountId === FIRM_ID
  const salaries = state.staff.reduce(
    (sum, member) => sum + (getEmployer(member.accountId) === accountId ? getSalary(member) : 0),
    0,
  )
  const rent = isFirm ? getRent(state, getOfficeTier(state).rentPerMinute) : getTeamRent(state, accountId)
  const equipment = isFirm
    ? getInstalledLevels(state).reduce((sum, level) => sum + level.upkeepPerMinute, 0)
    : 0
  const cleaning = isFirm ? getCleaningCosts(state) : 0
  const pictures = isFirm ? getAllEyeCosts(state) : 0
  return { salaries, rent, equipment, cleaning, pictures, total: salaries + rent + equipment + cleaning + pictures }
}

/** Every account pays its own running costs, every tick. */
export function processUpkeep(state: GameState, dt: number, _mods: GameModifiers): GameState {
  const minutes = dt / 60
  const accounts = { ...state.accounts }
  for (const account of Object.values(state.accounts)) {
    accounts[account.id] = charge(account, getUpkeepBreakdown(state, account.id).total * minutes)
  }
  return {
    ...state,
    accounts,
    staff: state.staff.map((member) => ({
      ...member,
      record: {
        ...member.record,
        salary: member.record.salary + getSalary(member) * minutes,
      },
    })),
  }
}

/**
 * Dividends that have built up pay first, before new shares or cash get them, then
 * cash pays. So at 100% coverage or more, running costs hardly touch cash. What
 * is left becomes a debt that lowers morale.
 */
function charge(account: AccountState, costs: number): AccountState {
  const { upkeep } = account
  const due = upkeep.unpaid + costs
  if (due <= 0) return account

  let accrued = 0
  for (const amount of Object.values(account.accruedDividends)) accrued += amount
  const fromDividends = Math.min(accrued, due)
  const fromCash = Math.min(Math.max(0, account.cash), due - fromDividends)

  return {
    ...account,
    cash: account.cash - fromCash,
    accruedDividends:
      fromDividends > 0
        ? takeShare(account.accruedDividends, fromDividends / accrued)
        : account.accruedDividends,
    upkeep: {
      unpaid: Math.max(0, due - fromDividends - fromCash),
      paidFromDividends: upkeep.paidFromDividends + fromDividends,
      paidFromCash: upkeep.paidFromCash + fromCash,
    },
    stats: { ...account.stats, totalDividends: account.stats.totalDividends + fromDividends },
  }
}

/** Takes the same share from every asset, so none is drained first. */
function takeShare(amounts: Readonly<Record<string, number>>, share: number): Record<string, number> {
  const next: Record<string, number> = {}
  for (const [id, amount] of Object.entries(amounts)) {
    const left = amount * (1 - share)
    if (left > 0) next[id] = left
  }
  return next
}
