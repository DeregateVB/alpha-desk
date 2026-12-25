import type {
  AccountId,
  Accounts,
  AccountState,
  AssetId,
  AssetState,
  CashReserve,
  GameState,
  GoalArg,
  Holding,
  SavingsGoal,
} from '../../types/game'
import { createAccount, createFirmAccount, FIRM_ID } from '../accounts'
import { getReserveError } from '../reserve'
import { isGoalKind } from '../savings'
import { complete, isRecord, toNumber, toRecord } from './raw'

/** Money. */

/** Anything saved before accounts existed belongs to the trading firm. */
export const toAccountId = (value: unknown, accounts: Accounts): AccountId =>
  typeof value === 'string' && Object.hasOwn(accounts, value) ? value : FIRM_ID

function hydrateReserve(raw: unknown, fresh: CashReserve): CashReserve {
  const { unit, size } = toRecord(raw)
  if ((unit !== 'percent' && unit !== 'money') || typeof size !== 'number') return fresh
  const reserve: CashReserve = { unit, size }
  return getReserveError(reserve) ? fresh : reserve
}

export const hydrateSavings = (raw: unknown, accounts: Accounts): GameState['savings'] =>
  Object.fromEntries(
    Object.entries(toRecord(raw))
      .filter(([accountId]) => Object.hasOwn(accounts, accountId))
      .map(([accountId, plan]) => [accountId, { goals: hydrateGoals(toRecord(plan).goals) }]),
  )

const hydrateGoals = (raw: unknown): SavingsGoal[] => (Array.isArray(raw) ? raw : []).flatMap(hydrateGoal)

function hydrateGoal(raw: unknown, index: number): SavingsGoal[] {
  const { kind, args, isAutomatic } = toRecord(raw)
  if (typeof kind !== 'string' || !isGoalKind(kind) || !Array.isArray(args)) return []
  const isArg = (arg: unknown): arg is GoalArg => typeof arg === 'string' || Number.isFinite(arg)
  if (!args.every(isArg)) return []
  return [complete<SavingsGoal>({ id: index + 1, kind, args, isAutomatic: isAutomatic === true })]
}

function hydrateAccount(
  raw: unknown,
  fresh: AccountState,
  assets: Readonly<Record<AssetId, AssetState>>,
): AccountState {
  const saved = toRecord(raw)
  const rawHoldings = toRecord(saved.holdings)
  const rawAccrued = toRecord(saved.accruedDividends)
  const upkeep = toRecord(saved.upkeep)
  const stats = toRecord(saved.stats)

  const holdings: Record<AssetId, Holding> = {}
  const accruedDividends: Record<AssetId, number> = {}
  for (const id of Object.keys(assets)) {
    const holding = toRecord(rawHoldings[id])
    const shares = toNumber(holding.shares, 0, 0)
    if (shares > 0) {
      const value = shares * (assets[id]?.price ?? 0)
      holdings[id] = { shares, costBasis: toNumber(holding.costBasis, value, 0) }
    }
    const accrued = toNumber(rawAccrued[id], 0, 0)
    if (accrued > 0) accruedDividends[id] = accrued
  }

  return {
    id: fresh.id,
    name: typeof saved.name === 'string' ? saved.name : fresh.name,
    cash: toNumber(saved.cash, fresh.cash),
    reserve: hydrateReserve(saved.reserve, fresh.reserve),
    holdings,
    accruedDividends,
    reinvestsDividends: saved.reinvestsDividends === true,
    sweepableDividends: toNumber(saved.sweepableDividends, 0, 0),
    upkeep: {
      unpaid: toNumber(upkeep.unpaid, 0, 0),
      paidFromDividends: toNumber(upkeep.paidFromDividends, 0, 0),
      paidFromCash: toNumber(upkeep.paidFromCash, 0, 0),
    },
    stats: {
      totalDividends: toNumber(stats.totalDividends, 0),
      totalFees: toNumber(stats.totalFees, 0),
      realizedPnl: toNumber(stats.realizedPnl, 0),
    },
  }
}

export function hydrateAccounts(raw: unknown, assets: Readonly<Record<AssetId, AssetState>>): Accounts {
  const saved = toRecord(raw)
  const accounts: Accounts = { firm: hydrateAccount(saved.firm, createFirmAccount(), assets) }
  for (const [id, account] of Object.entries(saved)) {
    if (id === FIRM_ID || !isRecord(account)) continue
    accounts[id] = hydrateAccount(account, createAccount(id, id, 0), assets)
  }
  return accounts
}
