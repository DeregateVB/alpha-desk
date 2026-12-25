import { DEPOT_RANGES } from '../../data/depot'
import { ARCHETYPES_BY_ID } from '../../data/staff'
import { TICKS_PER_DAY } from '../../data/config'
import type { Destination, PageId } from '../../data/tabs'
import type { AccountId, AssetId, DepotPoint, GameState } from '../../types/game'
import { FIRM_ID, FUND_ID, getAccount, isClientAccount, isTeamAccount } from '../accounts'
import { getDepotAccounts, getDepotPoint, getLots, type DepotLot } from '../depot'
import { getExposure } from '../exposure'
import { getAssetLabel, getMarket } from '../listings'
import { getAccountName } from '../teams'
import { getOpinionViews, getPositionStory, type OpinionView, type TradeStory } from '../tradeStory'

/** What the Depot tab shows. */

export type DepotPageId = PageId<'depot'>

/** The money whose shares are looked at: one account, or several that belong together. */
interface DepotPot {
  id: string
  name: string
  accountIds: readonly AccountId[]
}

/** The first one is what the depot opens with. Investors own the fund, so it is never added to the rest. */
function getPots(state: GameState): DepotPot[] {
  const single = getDepotAccounts(state).map(({ id }) => ({ id, name: getAccountName(state, id), accountIds: [id] }))
  const own = single.filter(({ id }) => id === FIRM_ID || isTeamAccount(id)).map(({ id }) => id)
  return own.length > 1 ? [{ id: 'all-teams', name: 'All teams', accountIds: own }, ...single] : single
}

/** Unknown ones have nothing, such as a team that was just closed. */
const getAccountIds = (state: GameState, potId: string): readonly AccountId[] => getPots(state).find(({ id }) => id === potId)?.accountIds ?? []

const getPotLots = (state: GameState, potId: string): DepotLot[] => getAccountIds(state, potId).flatMap((id) => getLots(state, id))

/** What a lot belongs to, in one way of looking at the depot. */
interface Group {
  id: string
  title: string
  note: string
  /** Where the player finds more about it. */
  open?: Destination & { picked?: string }
}

const NOBODY: Group = { id: 'nobody', title: 'No trader', note: 'Bought by a rule, or left behind' }

const getHolder = (state: GameState, { position }: DepotLot): Group => {
  const person = position && state.staff.find(({ id }) => id === position.traderId)
  if (!person) return NOBODY
  const isExtra = isTeamAccount(person.accountId)
  const title = ARCHETYPES_BY_ID.get(person.archetypeId)?.name ?? ''
  const work = isExtra ? `${title}, ${getAccountName(state, person.accountId)}` : title
  return {
    id: person.id,
    title: person.name,
    note: isClientAccount(person.accountId) ? 'Away with a client' : work,
    open: { tab: 'staff', page: isExtra ? 'teams' : 'team', picked: person.id },
  }
}

const getTeam = (state: GameState, { accountId }: DepotLot): Group => {
  const group = { id: accountId, title: getAccountName(state, accountId) }
  if (isTeamAccount(accountId)) return { ...group, note: 'Extra team', open: { tab: 'staff', page: 'teams' } }
  return accountId === FUND_ID
    ? { ...group, note: 'Money of investors', open: { tab: 'firm', page: 'fund' } }
    : { ...group, note: 'Led by you', open: { tab: 'staff', page: 'team' } }
}

const getSectorOf = (state: GameState, id: AssetId): string => getMarket(state).byId.get(id)?.sector ?? 'Other'

/** The ways to look at the same shares, by subtab. Another way is one more entry here and in `TABS`. */
const GROUPINGS: Record<DepotPageId, (state: GameState, lot: DepotLot) => Group> = {
  stocks: (state, { assetId }) => {
    const { ticker, name } = getAssetLabel(state, assetId)
    return { id: assetId, title: ticker, note: name }
  },
  traders: getHolder,
  teams: getTeam,
  industries: (state, { assetId }) => {
    const sector = getSectorOf(state, assetId)
    return { id: sector, title: sector, note: '' }
  },
}

export interface LotView {
  key: string
  assetId: AssetId
  ticker: string
  name: string
  holder: Group
  team: string
  shares: number
  worth: number
  /** What it would bring now, after what it cost. */
  gain: number
  /** The same as a part of what was paid. */
  growth: number
  /** Null for shares that no trader looks after. */
  heldDays: number | null
}

export interface DepotEntry extends Group {
  worth: number
  paid: number
  gain: number
  growth: number
  /** Its part of the whole depot. */
  share: number
  /** The largest first. */
  lots: LotView[]
}

export const DEPOT_SORTS: readonly { id: string; label: string; compare: (a: DepotEntry, b: DepotEntry) => number }[] = [
  { id: 'worth', label: 'Largest first', compare: (a, b) => b.worth - a.worth },
  { id: 'gain', label: 'Most gained', compare: (a, b) => b.gain - a.gain },
  { id: 'loss', label: 'Most lost', compare: (a, b) => a.gain - b.gain },
]

const getGrowth = (gain: number, paid: number): number => (paid > 0 ? gain / paid : 0)

const getKey = ({ accountId, assetId, position }: DepotLot): string => `${accountId}:${assetId}:${position?.traderId}:${position?.openedTick}`

function viewLot(state: GameState, lot: DepotLot): LotView {
  const { assetId, shares, worth, paid, position } = lot
  const { ticker, name } = getAssetLabel(state, assetId)
  const holder = getHolder(state, lot)
  return {
    key: getKey(lot),
    assetId,
    ticker,
    name,
    holder,
    team: getAccountName(state, lot.accountId),
    shares,
    worth,
    gain: worth - paid,
    growth: getGrowth(worth - paid, paid),
    heldDays: position && Math.floor((state.tick - position.openedTick) / TICKS_PER_DAY),
  }
}

/** The depot in one way of looking at it, the largest entry first. */
export function getDepotEntries(state: GameState, potId: string, pageId: DepotPageId): DepotEntry[] {
  const lots = getPotLots(state, potId)
  const all = lots.reduce((sum, { worth }) => sum + worth, 0)
  const groups = new Map<string, { group: Group; lots: DepotLot[] }>()
  for (const lot of lots) {
    const group = GROUPINGS[pageId](state, lot)
    const known = groups.get(group.id)
    if (known) known.lots.push(lot)
    else groups.set(group.id, { group, lots: [lot] })
  }
  return [...groups.values()]
    .map(({ group, lots: own }) => {
      const worth = own.reduce((sum, lot) => sum + lot.worth, 0)
      const paid = own.reduce((sum, lot) => sum + lot.paid, 0)
      return {
        ...group,
        worth,
        paid,
        gain: worth - paid,
        growth: getGrowth(worth - paid, paid),
        share: all > 0 ? worth / all : 0,
        lots: own.map((lot) => viewLot(state, lot)).sort((a, b) => b.worth - a.worth),
      }
    })
    .sort((a, b) => b.worth - a.worth)
}

export interface DepotSummary {
  worth: number
  cash: number
  /** Of everything that is held now. */
  gain: number
  growth: number
  /** Different stocks and funds. */
  count: number
  /** Where most of the money is. Null for an empty depot. */
  largestStock: DepotEntry | null
  largestIndustry: DepotEntry | null
}

export function getDepotSummary(state: GameState, potId: string = getPots(state)[0]?.id ?? FIRM_ID): DepotSummary {
  const stocks = getDepotEntries(state, potId, 'stocks')
  const worth = stocks.reduce((sum, entry) => sum + entry.worth, 0)
  const paid = stocks.reduce((sum, entry) => sum + entry.paid, 0)
  return {
    worth,
    cash: getAccountIds(state, potId).reduce((sum, id) => sum + (getAccount(state, id)?.cash ?? 0), 0),
    gain: worth - paid,
    growth: getGrowth(worth - paid, paid),
    count: stocks.length,
    largestStock: stocks[0] ?? null,
    largestIndustry: getDepotEntries(state, potId, 'industries')[0] ?? null,
  }
}

/** The pots of money that have a depot, for picking one. */
export const getDepotOptions = (state: GameState) => getPots(state).map(({ id, name }) => ({ id, name }))

export interface CurveView {
  /** Oldest first. The last one is now. */
  points: readonly { daysAgo: number; worth: number; gain: number }[]
  /** How far back it really goes. */
  days: number
  /** What the shares earned in that time, those sold since then included. */
  gain: number
}

/** The length of each range in market days. Null for the whole time. */
export const getRangeOptions = () =>
  DEPOT_RANGES.map(({ id, every, points, isEndless }) => ({ id, days: isEndless ? null : (every * points) / TICKS_PER_DAY }))

/** The last note at each of these times. A team that came later has nothing to add before its first one. */
function readAt(points: readonly DepotPoint[], ticks: readonly number[]): DepotPoint[] {
  let at = 0
  return ticks.map((tick) => {
    while ((points[at + 1]?.[0] ?? Infinity) <= tick) at++
    const [, worth, gain] = points[at]!
    return [tick, points[0]![0] > tick && at === 0 ? 0 : worth, gain]
  })
}

/** Adds up the notes of several accounts. */
function addCurves(curves: readonly (readonly DepotPoint[])[]): readonly DepotPoint[] {
  const [first, ...others] = curves
  if (!first || others.length === 0) return first ?? []
  const ticks = [...new Set(curves.flatMap((points) => points.map(([tick]) => tick)))].sort((a, b) => a - b)
  return curves
    .map((points) => readAt(points, ticks))
    .reduce((sum, points) => sum.map(([tick, worth, gain], i) => [tick, worth + (points[i]?.[1] ?? 0), gain + (points[i]?.[2] ?? 0)]))
}

function getAccountCurve(state: GameState, accountId: AccountId, rangeId: string): readonly DepotPoint[] {
  const saved = state.depot[accountId]?.curves[rangeId]
  if (!saved?.[0]) return []
  const now = getDepotPoint(state, accountId)
  return saved.at(-1)?.[0] === now[0] ? saved : [...saved, now]
}

/** Null while there are no notes yet. */
export function getDepotCurve(state: GameState, potId: string, rangeId: string): CurveView | null {
  const curves = getAccountIds(state, potId).map((id) => getAccountCurve(state, id, rangeId)).filter((points) => points.length > 0)
  const points = addCurves(curves)
  const [first] = points
  const last = points.at(-1)
  if (!first || !last || points.length < 2) return null
  const toDays = (tick: number) => (state.tick - tick) / TICKS_PER_DAY
  return {
    points: points.map(([tick, worth, gain]) => ({ daysAgo: toDays(tick), worth, gain })),
    days: toDays(first[0]),
    gain: last[2] - first[2],
  }
}

export interface DepotStockView {
  price: number
  history: readonly number[]
  /** More of the same company, through funds that the account has. */
  throughFunds: number
  /** Why each lot was bought, by its key. */
  stories: ReadonlyMap<string, TradeStory>
  /** What each holder thinks of it now, by their id. */
  opinions: ReadonlyMap<string, OpinionView>
}

/** What else there is to know about one stock in the depot. Only for the one that is open. */
export function getDepotStock(state: GameState, potId: string, assetId: AssetId): DepotStockView {
  const accountIds = getAccountIds(state, potId)
  const { price = 0, history = [] } = state.assets[assetId] ?? {}
  return {
    price,
    history: [...history, price],
    throughFunds: accountIds.reduce((sum, id) => {
      const account = getAccount(state, id)
      return sum + (account ? (getExposure(state, account).get(assetId)?.throughFunds ?? 0) : 0)
    }, 0),
    stories: new Map(
      getPotLots(state, potId).flatMap((lot): [string, TradeStory][] => {
        const story = lot.assetId === assetId && lot.position && getPositionStory(lot.position)
        return story ? [[getKey(lot), story]] : []
      }),
    ),
    opinions: new Map(accountIds.flatMap((id) => getOpinionViews(state, assetId, id)).map((opinion) => [opinion.traderId, opinion])),
  }
}
