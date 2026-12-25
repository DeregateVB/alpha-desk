import { DEPOT_RANGES, type DepotRange } from '../data/depot'
import { TICKS_PER_DAY } from '../data/config'
import type { AccountId, AccountState, AssetId, DepotPoint, DepotRecord, DeskPosition, GameState } from '../types/game'
import { FIRM_ID, FUND_ID, getAccount, isTeamAccount } from './accounts'
import { SHARE_ROUNDING } from './positions'

/**
 * The depot: which shares an account has, who looks after them, and how that went over time.
 * It only reads and remembers. Nobody in the game decides anything by it.
 */

/** Shares of one asset that one person looks after. */
export interface DepotLot {
  accountId: AccountId
  assetId: AssetId
  shares: number
  /** Cash paid, costs included. */
  paid: number
  worth: number
  /** The trade behind it. Null for shares that no trader looks after. */
  position: DeskPosition | null
}

/** The accounts that have a depot now. A new pot of money of the firm is one more entry. */
export const getDepotAccounts = (state: Pick<GameState, 'accounts'>): AccountState[] =>
  [FIRM_ID, ...Object.keys(state.accounts).filter(isTeamAccount), FUND_ID].flatMap((id) => getAccount(state, id) ?? [])

/** Goes once through the trades and once through the shares, so it stays fast with many of them. */
export function getLots(state: Pick<GameState, 'accounts' | 'assets' | 'desk'>, accountId: AccountId): DepotLot[] {
  const account = getAccount(state, accountId)
  if (!account) return []
  const priceOf = (id: AssetId) => state.assets[id]?.price ?? 0
  const free = new Map(Object.entries(account.holdings).map(([id, { shares, costBasis }]) => [id, { shares, paid: costBasis }]))
  const lots: DepotLot[] = []
  for (const position of state.desk.positions) {
    if (position.accountId !== accountId) continue
    const { assetId, shares, costBasis: paid } = position
    lots.push({ accountId, assetId, shares, paid, worth: shares * priceOf(assetId), position })
    const rest = free.get(assetId)
    if (rest) free.set(assetId, { shares: rest.shares - shares, paid: rest.paid - paid })
  }
  for (const [assetId, { shares, paid }] of free) {
    if (shares <= SHARE_ROUNDING) continue
    lots.push({ accountId, assetId, shares, paid: Math.max(0, paid), worth: shares * priceOf(assetId), position: null })
  }
  return lots
}

/** What the shares are worth, and what they have earned since the notes began. */
export function getDepotPoint(state: GameState, accountId: AccountId): DepotPoint {
  let worth = 0
  let open = 0
  for (const lot of getLots(state, accountId)) {
    worth += lot.worth
    open += lot.worth - lot.paid
  }
  return [state.tick, toCents(worth), toCents((state.depot[accountId]?.earned ?? 0) + open)]
}

const toCents = (value: number): number => Math.round(value * 100) / 100

// The notes -----------------------------------------------------------------------------

/** A stage at the end of each tick, when everything has been bought and sold. */
export function keepDepot(state: GameState): GameState {
  let depot = state.depot
  for (const account of getDepotAccounts(state)) {
    const before = depot[account.id]
    if (!before && Object.keys(account.holdings).length === 0) continue
    const counted = countResults(state, account, before)
    if (counted !== before) depot = { ...depot, [account.id]: counted }
  }
  const next = depot === state.depot ? state : { ...state, depot }
  return state.tick % TICKS_PER_DAY === 0 ? drawCurves(next) : next
}

/** Adds what sales and dividends brought in this tick. */
function countResults(state: GameState, { id, stats }: AccountState, before: DepotRecord | undefined): DepotRecord {
  const counted = { realized: stats.realizedPnl, dividends: stats.totalDividends }
  if (!before) return { earned: 0, counted, curves: {} }
  const { realized, dividends } = before.counted
  if (counted.realized === realized && counted.dividends === dividends) return before
  const sold = counted.realized === realized ? 0 : (getTraderResult(state, id) ?? counted.realized - realized)
  return { ...before, earned: before.earned + sold + counted.dividends - dividends, counted }
}

/**
 * What traders made with sales in this tick. The totals of an account know nothing of clumsy
 * orders and critical trades, but the trades do. Null if no trader sold anything.
 */
function getTraderResult({ desk, staff, tick }: GameState, accountId: AccountId): number | null {
  let result: number | null = null
  for (const trade of desk.trades) {
    // The newest ones come first.
    if (trade.tick !== tick) break
    if (trade.profit === null || staff.find(({ id }) => id === trade.traderId)?.accountId !== accountId) continue
    result = (result ?? 0) + trade.profit
  }
  return result
}

function drawCurves(state: GameState): GameState {
  const depot: Record<AccountId, DepotRecord> = {}
  let isNew = false
  for (const [id, record] of Object.entries(state.depot)) {
    // A fund that closed takes its depot along.
    if (!getAccount(state, id)) {
      isNew = true
      continue
    }
    depot[id] = record
    const due = DEPOT_RANGES.filter((range) => isDue(range, record.curves[range.id], state.tick))
    if (due.length === 0) continue
    isNew = true
    const point = getDepotPoint(state, id)
    const added = due.map((range) => [range.id, addPoint(range, record.curves[range.id], point)])
    depot[id] = { ...record, curves: { ...record.curves, ...Object.fromEntries(added) } }
  }
  return isNew ? { ...state, depot } : state
}

function isDue({ every, isEndless }: DepotRange, points: readonly DepotPoint[] = [], tick: number): boolean {
  const [first, second] = points
  const last = points.at(-1)
  const step = isEndless && first && second ? second[0] - first[0] : every
  return !last || tick - last[0] >= step
}

export function addPoint({ points: most, isEndless }: DepotRange, points: readonly DepotPoint[] = [], point: DepotPoint): DepotPoint[] {
  const all = [...points, point]
  if (all.length <= most) return all
  return isEndless ? all.filter((_, i) => i % 2 === 0) : all.slice(-most)
}
