import { SECONDS_PER_YEAR } from '../data/config'
import type { AccountState, AssetDefinition, AssetId, DeskPosition, GameModifiers, GameState } from '../types/game'
import { isClientAccount } from './accounts'
import { isSweeping, isTradedBy } from './automationRule'
import { getHouseRoom } from './houseMoney'
import { getMarket } from './listings'
import { getFreeHolding } from './positions'
import { getSpendable } from './reserve'

/** Annual yield after bonuses and, for funds, after the expense ratio. */
export function getNetYield(def: AssetDefinition, mods: GameModifiers): number {
  const gross = def.dividendYieldAnnual * mods.dividendYieldMult
  return Math.max(0, gross - def.expenseRatioAnnual * mods.feeMult)
}

/**
 * Dividends build up every tick and are paid out on the asset's interval, so
 * holding for part of a period earns that part, and buying just before a payout
 * earns almost nothing.
 */
export function processDividends(state: GameState, dt: number, mods: GameModifiers): GameState {
  const accounts = { ...state.accounts }
  const payouts: Payout[] = []
  for (const account of Object.values(state.accounts)) {
    accounts[account.id] = stepDividends(state, account, dt, mods, payouts)
  }
  if (payouts.length === 0) return { ...state, accounts }
  const positions = growPositions(noteIncome(state.desk.positions, payouts), state.accounts, accounts)
  return creditIncome({ ...state, accounts, desk: { ...state.desk, positions } }, state.desk.positions, payouts)
}

/** A dividend that an account just got, for each share that it had. */
interface Payout {
  accountId: string
  assetId: AssetId
  perShare: number
}

const getIncome = ({ accountId, assetId, shares }: DeskPosition, payouts: readonly Payout[]): number =>
  shares * (payouts.find((payout) => payout.accountId === accountId && payout.assetId === assetId)?.perShare ?? 0)

/** Each trade remembers what it brought. */
const noteIncome = (positions: readonly DeskPosition[], payouts: readonly Payout[]): DeskPosition[] =>
  positions.map((position) => {
    const income = getIncome(position, payouts)
    return income > 0 ? { ...position, income: (position.income ?? 0) + income } : position
  })

/**
 * And so does the trader who picked it. It is a count of its own and no part of `grossAlpha`, because the
 * account has the money already, and what people earn while the player is away would count it twice.
 */
function creditIncome(state: GameState, positions: readonly DeskPosition[], payouts: readonly Payout[]): GameState {
  const byTrader = new Map<string, number>()
  for (const position of positions) {
    // With the money of a client it is not the firm's.
    if (isClientAccount(position.accountId)) continue
    const income = getIncome(position, payouts)
    if (income > 0) byTrader.set(position.traderId, (byTrader.get(position.traderId) ?? 0) + income)
  }
  if (byTrader.size === 0) return state
  return {
    ...state,
    staff: state.staff.map((member) => {
      const income = byTrader.get(member.id)
      return income ? { ...member, record: { ...member.record, dividends: (member.record.dividends ?? 0) + income } } : member
    }),
  }
}

/**
 * Whoever looks after shares also looks after what their dividends bought. Otherwise nobody would,
 * and the desk would sell it at once.
 */
function growPositions(
  positions: DeskPosition[],
  before: GameState['accounts'],
  after: GameState['accounts'],
): DeskPosition[] {
  if (Object.keys(after).every((id) => after[id]?.holdings === before[id]?.holdings)) return positions
  const hold = (accounts: GameState['accounts'], accountId: string, assetId: AssetId) =>
    accounts[accountId]?.holdings[assetId]
  return positions.map((position) => {
    const old = hold(before, position.accountId, position.assetId)
    const now = hold(after, position.accountId, position.assetId)
    if (!old || !now || old.shares <= 0 || now.shares === old.shares) return position
    const part = position.shares / old.shares
    return {
      ...position,
      shares: position.shares + part * (now.shares - old.shares),
      costBasis: position.costBasis + part * (now.costBasis - old.costBasis),
    }
  })
}

/** Shares that a rule keeps grow only as far as rules may invest. */
const isFull = (state: GameState, account: AccountState, def: AssetDefinition): boolean =>
  state.automation.rules.some((rule) => isTradedBy(rule, account.id, def)) &&
  getFreeHolding(state, account, def.id) !== undefined &&
  getHouseRoom(state, account) <= 0

function stepDividends(
  state: GameState,
  account: AccountState,
  dt: number,
  mods: GameModifiers,
  payouts: Payout[],
): AccountState {
  const accruedDividends = { ...account.accruedDividends }
  let { holdings } = account
  let paid = 0
  let paidInCash = 0

  for (const def of getMarket(state).assets) {
    const holding = holdings[def.id]
    // Runs for every asset and account in every tick, and most accounts hold only a few.
    if (!holding && !accruedDividends[def.id]) continue
    const asset = state.assets[def.id]
    if (!asset) continue
    const earned = holding
      ? (holding.shares * asset.price * getNetYield(def, mods) * dt) / SECONDS_PER_YEAR
      : 0
    const accrued = (accruedDividends[def.id] ?? 0) + earned
    if (accrued <= 0) continue
    if (state.tick % def.payoutIntervalTicks !== 0) {
      accruedDividends[def.id] = accrued
      continue
    }

    paid += accrued
    if (holding && holding.shares > 0) payouts.push({ accountId: account.id, assetId: def.id, perShare: accrued / holding.shares })
    delete accruedDividends[def.id]
    // Reinvesting happens at the market price, with no fee or slippage. A position
    // that has been sold pays cash instead of being reopened, and so does everything while the
    // player still saves for something.
    if (holding && account.reinvestsDividends && getSpendable(state, account.id) > 0 && !isFull(state, account, def)) {
      const more = { shares: holding.shares + accrued / asset.price, costBasis: holding.costBasis + accrued }
      holdings = { ...holdings, [def.id]: more }
    } else {
      paidInCash += accrued
    }
  }

  return {
    ...account,
    holdings,
    accruedDividends,
    cash: account.cash + paidInCash,
    // Without an active sweep rule nothing is saved up, so a new rule does not
    // spend old income at once.
    sweepableDividends:
      paidInCash > 0
        ? isSweeping(state, account.id)
          ? account.sweepableDividends + paidInCash
          : 0
        : account.sweepableDividends,
    stats: { ...account.stats, totalDividends: account.stats.totalDividends + paid },
  }
}
