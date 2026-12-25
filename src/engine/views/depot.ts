import { DEPOT_RANGES } from '../../data/depot'
import { ARCHETYPES_BY_ID } from '../../data/staff'
import { TICKS_PER_DAY } from '../../data/config'
import type { PageId } from '../../data/tabs'
import type { AccountId, AssetId, DepotPoint, GameState } from '../../types/game'
import { FIRM_ID, getAccount, isClientAccount } from '../accounts'
import { getDepotAccounts, getDepotPoint, getLots, type DepotLot } from '../depot'
import { getExposure } from '../exposure'
import { getAssetLabel, getMarket } from '../listings'
import { getOpinionViews, getPositionStory, type OpinionView, type TradeStory } from '../tradeStory'

/** What the Depot tab shows. */

export type DepotPageId = PageId<'depot'>

/** What a lot belongs to, in one way of looking at the depot. */
interface Group {
  id: string
  title: string
  note: string
}

const NOBODY: Group = { id: 'nobody', title: 'No trader', note: 'Bought by a rule, or left behind' }

const getHolder = ({ staff }: GameState, { position }: DepotLot): Group => {
  const person = position && staff.find(({ id }) => id === position.traderId)
  if (!person) return NOBODY
  const note = isClientAccount(person.accountId) ? 'Away with a client' : (ARCHETYPES_BY_ID.get(person.archetypeId)?.name ?? '')
  return { id: person.id, title: person.name, note }
}

const getSectorOf = (state: GameState, id: AssetId): string => getMarket(state).byId.get(id)?.sector ?? 'Other'

/** The ways to look at the same shares, by subtab. A view by team is one more entry here and in `TABS`. */
const GROUPINGS: Record<DepotPageId, (state: GameState, lot: DepotLot) => Group> = {
  stocks: (state, { assetId }) => {
    const { ticker, name } = getAssetLabel(state, assetId)
    return { id: assetId, title: ticker, note: name }
  },
  traders: getHolder,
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

const getKey = ({ assetId, position }: DepotLot): string => `${assetId}:${position?.traderId}:${position?.openedTick}`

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
    shares,
    worth,
    gain: worth - paid,
    growth: getGrowth(worth - paid, paid),
    heldDays: position && Math.floor((state.tick - position.openedTick) / TICKS_PER_DAY),
  }
}

/** The depot in one way of looking at it, the largest entry first. */
export function getDepotEntries(state: GameState, accountId: AccountId, pageId: DepotPageId): DepotEntry[] {
  const lots = getLots(state, accountId)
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

export function getDepotSummary(state: GameState, accountId: AccountId = FIRM_ID): DepotSummary {
  const stocks = getDepotEntries(state, accountId, 'stocks')
  const worth = stocks.reduce((sum, entry) => sum + entry.worth, 0)
  const paid = stocks.reduce((sum, entry) => sum + entry.paid, 0)
  return {
    worth,
    cash: getAccount(state, accountId)?.cash ?? 0,
    gain: worth - paid,
    growth: getGrowth(worth - paid, paid),
    count: stocks.length,
    largestStock: stocks[0] ?? null,
    largestIndustry: getDepotEntries(state, accountId, 'industries')[0] ?? null,
  }
}

/** The pots of money that have a depot, for picking one. */
export const getDepotOptions = (state: GameState) => getDepotAccounts(state).map(({ id, name }) => ({ id, name }))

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

/** Null while there are no notes yet. */
export function getDepotCurve(state: GameState, accountId: AccountId, rangeId: string): CurveView | null {
  const saved = state.depot[accountId]?.curves[rangeId]
  const first = saved?.[0]
  if (!saved || !first) return null
  const now = getDepotPoint(state, accountId)
  const points: readonly DepotPoint[] = saved.at(-1)?.[0] === now[0] ? saved : [...saved, now]
  if (points.length < 2) return null
  const toDays = (tick: number) => (state.tick - tick) / TICKS_PER_DAY
  return {
    points: points.map(([tick, worth, gain]) => ({ daysAgo: toDays(tick), worth, gain })),
    days: toDays(first[0]),
    gain: now[2] - first[2],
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
export function getDepotStock(state: GameState, accountId: AccountId, assetId: AssetId): DepotStockView {
  const account = getAccount(state, accountId)
  const { price = 0, history = [] } = state.assets[assetId] ?? {}
  return {
    price,
    history: [...history, price],
    throughFunds: account ? (getExposure(state, account).get(assetId)?.throughFunds ?? 0) : 0,
    stories: new Map(
      getLots(state, accountId).flatMap((lot): [string, TradeStory][] => {
        const story = lot.assetId === assetId && lot.position && getPositionStory(lot.position)
        return story ? [[getKey(lot), story]] : []
      }),
    ),
    opinions: new Map(getOpinionViews(state, assetId, accountId).map((opinion) => [opinion.traderId, opinion])),
  }
}
