import { MIN_DESK_ORDER } from '../../data/config'
import { getAccount } from '../accounts'
import { getOwed } from '../fund'
import type { NumberRange } from '../../data/automation'
import { TICKS_PER_DAY } from '../../data/config'
import { ARCHETYPES_BY_ID } from '../../data/staff'
import type { AccountId, AccountState, CashReserve, DeskTrade, GameState, OptionKind, StaffMember } from '../../types/game'
import type { AdvisedByView } from '../adviceView'
import { getAdvisedByView } from '../adviceView'
import type { WatchedByView } from '../watchingView'
import { getWatchedByView } from '../watchingView'
import type { BackedByView } from '../backingView'
import { getBackedByView } from '../backingView'
import { getReasonLabel, getTraderBudget, getTraderStyle } from '../desk'
import type { ContributionView } from '../influence'
import { viewContributions } from '../influence'
import { getAssetLabel, getMarket } from '../listings'
import type { LookView } from '../looks'
import { getLookView, getSideLookViews } from '../looks'
import { getContractsOf, getContractWorth, getDaysLeft } from '../options'
import { getPositions } from '../positions'
import { getInvestable } from '../reserve'
import { getSpilloverScope, type SpilloverScope } from '../tags'
import type { TradeStory } from '../tradeStory'
import { getContractStory, getPositionStory, getTradeStory } from '../tradeStory'
import type { RuleField } from './automation'

/** What traders do with their money, and the cash that nobody touches. */

export interface TraderDeskView {
  /** How they trade at their skill on this assignment. */
  style: { name: string; description: string }
  closedTrades: number
  goodTrades: number
  /** What the player lets them invest. */
  budget: RuleField
  invested: number
  /** Most they may have invested now. */
  limit: number
  /** Most that they handle well. */
  handles: number
  /** Why they cannot buy anything now, or null. */
  holdUp: string | null
  /** What the desk leader does for them. */
  backed: BackedByView | null
  /** What analysts do for them. */
  advised: AdvisedByView | null
  /** Who checks their orders. */
  watched: WatchedByView | null
  /** The budget is more than that, so the player decides what happens with the rest. */
  choosesLimit: boolean
  stretch: boolean
  /** How much of their skill is left with the whole budget. */
  focus: number
  /** What they think about before the next order. */
  look: LookView | null
  /** What they study beside that, such as "buying NVDA". */
  sideLooks: string[]
  positions: PositionView[]
  /** Calls and puts that run. */
  contracts: ContractView[]
  /** Dividends of the shares that they looked after so far. */
  dividends: number
  /** Result of the open positions if they were valued now. */
  openResult: number
}

export interface PositionView {
  assetId: string
  ticker: string
  value: number
  result: number
  /** Dividends that it brought on top. */
  income: number
  /** Bought outside their own field. */
  isAway: boolean
  /** How far from it, in words. Null for their own field. */
  spillover: string | null
  /** Why they bought it. Null if that was never noted. */
  story: TradeStory | null
}

export interface ContractView {
  id: number
  kind: OptionKind
  ticker: string
  strike: number
  price: number
  value: number
  result: number
  daysLeft: number
  story: TradeStory | null
}

export interface TradeView {
  key: string
  traderId: string
  traderName: string
  /** Their job and how they trade. Null for somebody who has left. */
  traderKind: string | null
  actionType: 'buy' | 'sell'
  ticker: string
  /** Null for shares. */
  option: OptionKind | null
  /** Dividends that came in while they had it. */
  income: number
  shares: number
  total: number
  reason: string
  /** What a critical trade brought on top. 0 for a usual one. */
  critical: number
  /** What a contact in the industry took off the price. 0 for a usual one. */
  contact: number
  /** What the borrowed shares of a put cost. 0 for all else. */
  borrowCost: number
  profit: number | null
  /** Who helped, and what it did. */
  parts: ContributionView[]
  /** What they had in mind. Null if nobody decided it. */
  story: TradeStory | null
  daysAgo: number
}

function getTraderKind({ staff }: GameState, traderId: string): string | null {
  const trader = staff.find(({ id }) => id === traderId)
  if (!trader) return null
  return [ARCHETYPES_BY_ID.get(trader.archetypeId)?.name, getTraderStyle(trader).name.toLowerCase()].filter(Boolean).join(', ')
}

export const getTradeView = (state: GameState, trade: DeskTrade): TradeView => ({
  key: `${trade.tick}:${trade.traderId}:${trade.actionType}:${trade.assetId}${trade.option ?? ''}`,
  traderId: trade.traderId,
  traderName: trade.traderName,
  traderKind: getTraderKind(state, trade.traderId),
  actionType: trade.actionType,
  ticker: getAssetLabel(state, trade.assetId).ticker,
  option: trade.option ?? null,
  income: trade.income ?? 0,
  shares: trade.shares,
  total: trade.total,
  reason: getReasonLabel(trade),
  critical: trade.critical ?? 0,
  contact: trade.contact ?? 0,
  borrowCost: trade.borrowCost ?? 0,
  profit: trade.profit,
  parts: viewContributions(trade.parts ?? [], trade.traderName),
  story: getTradeStory(trade),
  daysAgo: Math.floor((state.tick - trade.tick) / TICKS_PER_DAY),
})

const PERCENT_RANGE: NumberRange = { min: 0, max: 100, step: 1 }

/** With one digit, so that a share never shows the crumbs of a division. */
export const toPercent = (share: number): number => Math.round(share * 1_000) / 10

export interface ReserveView {
  accountId: AccountId
  unit: CashReserve['unit']
  field: RuleField
  /** The reserve of today in each unit, for changing it. */
  inUnit: Record<CashReserve['unit'], CashReserve>
  target: number
  kept: number
  investable: number
  /** Dividends buy more of the same shares. */
  reinvests: boolean
}

export function getReserveView(state: GameState, account: AccountState): ReserveView {
  const { unit, size } = account.reserve
  const { cushion, target, kept, cash, targetPercent } = getInvestable(state, account)
  return {
    accountId: account.id,
    reinvests: account.reinvestsDividends,
    unit,
    field: {
      label: 'Keep in reserve',
      value: size,
      unit,
      ...(unit === 'percent' ? PERCENT_RANGE : { min: 0, max: 1_000_000_000, step: 100 }),
    },
    inUnit: {
      percent: { unit: 'percent', size: Math.round(targetPercent) },
      money: { unit: 'money', size: Math.round(cushion) },
    },
    target,
    kept,
    investable: cash,
  }
}

const SPILLOVER_WORDS: Readonly<Record<SpilloverScope, string>> = {
  tag: 'next to their field',
  sector: 'in the same industry',
  fund: 'a fund outside their field',
  market: 'outside their field',
}

/** The same checks as the desk makes before it looks for anything to buy. */
function getHoldUp(state: GameState, trader: StaffMember, room: number): string | null {
  const account = getAccount(state, trader.accountId)
  if (!account) return null
  if (account.upkeep.unpaid > 0 || getOwed(state, account.id) > 0) return 'Buys nothing until unpaid wages and waiting investors are paid.'
  if (room < MIN_DESK_ORDER) return 'Buys nothing: their budget is all invested. A sale or a higher share makes room.'
  if (getInvestable(state, account).cash < MIN_DESK_ORDER) return 'Buys nothing: no cash is free. The rest is kept in reserve.'
  return null
}

export function getTraderDeskView(state: GameState, trader: StaffMember): TraderDeskView {
  const { invested, limit, handles, allowed, focus } = getTraderBudget(state, trader)
  const positions = getPositions(state, trader).map((position) => {
    const { assetId, shares, costBasis, income = 0, isAway = false } = position
    const value = shares * (state.assets[assetId]?.price ?? 0)
    const story = getPositionStory(position)
    const def = getMarket(state).byId.get(assetId)
    const spillover = isAway && def ? SPILLOVER_WORDS[getSpilloverScope(state, trader.assignment, def)] : null
    return { assetId, ticker: getAssetLabel(state, assetId).ticker, value, result: value - costBasis, income, isAway, spillover, story }
  })
  const contracts = getContractsOf(state, trader).map((contract): ContractView => {
    const value = getContractWorth(state, contract)
    return {
      id: contract.id,
      kind: contract.kind,
      ticker: getAssetLabel(state, contract.assetId).ticker,
      strike: contract.strike,
      price: state.assets[contract.assetId]?.price ?? 0,
      value,
      result: value - contract.premium - contract.costs,
      daysLeft: getDaysLeft(state, contract),
      story: getContractStory(contract),
    }
  })
  return {
    style: getTraderStyle(trader),
    look: getLookView(state, trader.id),
    sideLooks: getSideLookViews(state, trader.id),
    closedTrades: trader.record.closedTrades,
    goodTrades: trader.record.goodTrades,
    budget: {
      label: 'May invest',
      value: toPercent(trader.mandate.budgetShare),
      unit: 'percent',
      ...PERCENT_RANGE,
    },
    invested,
    limit,
    handles,
    holdUp: getHoldUp(state, trader, limit - invested),
    backed: getBackedByView(state, trader),
    advised: getAdvisedByView(state, trader),
    watched: getWatchedByView(state, trader),
    choosesLimit: allowed > handles,
    stretch: trader.mandate.stretch === true,
    focus,
    positions,
    contracts,
    dividends: trader.record.dividends ?? 0,
    openResult: [...positions, ...contracts].reduce((sum, { result }) => sum + result, 0),
  }
}
