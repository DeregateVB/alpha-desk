import { ASSETS } from '../data/assets'
import {
  DESK_DAILY_TURNOVER,
  DESK_MAX_EDGE,
  DESK_TRADE_VOLATILITY,
  MAX_SKILL,
  RESEARCH_MAX_BOOST,
  RISK_CONTROL_EFFECT,
  TICKS_PER_DAY,
} from '../data/config'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type {
  AccountId,
  AccountState,
  AnalystMember,
  AssetId,
  AssignmentScope,
  GameModifiers,
  GameState,
  StaffRecord,
  TraderMember,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { nextGaussian } from './rng'
import { covers, getEffectiveness, isWorking } from './staffMember'
import { getRoundTripCosts, type TradingCosts } from './trading'

/**
 * The trading desk. Traders work the shares the player already holds: once per
 * market day each trades a slice of their book out and back. The holdings stay
 * as they are, and the profit or loss goes to cash.
 */

/** One trader's expected market day. */
export interface DeskTrade {
  traderId: string
  /** Where the profit or loss goes. */
  accountId: AccountId
  /** Portfolio value the trader works. */
  book: number
  /** Value traded today. */
  notional: number
  /** Expected profit from the trader's own skill, before costs. */
  expectedGross: number
  /** Standard deviation of the profit. */
  risk: number
  costs: TradingCosts
  /** Expected extra profit, credited to the analyst who found it. */
  research: { analystId: string; amount: number }[]
}

/** Specialists choose their share of the portfolio before generalists. */
const SCOPE_ORDER: Readonly<Record<AssignmentScope, number>> = { ticker: 0, sector: 1, macro: 2 }

export function getBookLimit(trader: TraderMember): number {
  const archetype = ARCHETYPES_BY_ID.get(trader.archetypeId)
  return archetype?.role === 'trader' ? archetype.bookLimit * trader.level : 0
}

/**
 * Plans one market day. No value is worked by two traders, and each asset uses
 * only its best analyst, so extra staff on the same assets do not stack.
 */
export function planDesk(state: GameState, mods: GameModifiers): DeskTrade[] {
  const working = state.staff.filter(isWorking)
  const traders = working
    .filter((m): m is TraderMember => m.role === 'trader')
    .sort((a, b) => SCOPE_ORDER[a.assignment.scope] - SCOPE_ORDER[b.assignment.scope])
  if (traders.length === 0) return []

  const analysts = working
    .filter((m): m is AnalystMember => m.role === 'analyst')
    .map((member) => ({ member, strength: getEffectiveness(member) }))
    .sort((a, b) => b.strength - a.strength)

  // Value not yet taken by a trader. Everyone works only their own account's shares.
  const freeByAccount = new Map<AccountId, Map<AssetId, number>>()
  for (const { id, holdings } of Object.values(state.accounts)) {
    const values = ASSETS.map((def): [AssetId, number] => [
      def.id,
      (holdings[def.id]?.shares ?? 0) * (state.assets[def.id]?.price ?? 0),
    ])
    freeByAccount.set(id, new Map(values))
  }

  return traders.map((trader) => {
    const edge = DESK_MAX_EDGE * getEffectiveness(trader)
    const limit = getBookLimit(trader)
    const research = new Map<string, number>()
    const free = freeByAccount.get(trader.accountId) ?? new Map<AssetId, number>()
    let book = 0

    for (const def of ASSETS) {
      if (!covers(trader.assignment, def)) continue
      const available = free.get(def.id) ?? 0
      const taken = Math.min(available, limit - book)
      if (taken <= 0) continue
      free.set(def.id, available - taken)
      book += taken

      const best = analysts.find(({ member }) => covers(member.assignment, def))
      if (!best) continue
      const extra = taken * DESK_DAILY_TURNOVER * edge * RESEARCH_MAX_BOOST * best.strength
      research.set(best.member.id, (research.get(best.member.id) ?? 0) + extra)
    }

    const notional = book * DESK_DAILY_TURNOVER
    const calm = 1 - RISK_CONTROL_EFFECT * (trader.skills.riskControl / MAX_SKILL)
    return {
      traderId: trader.id,
      accountId: trader.accountId,
      book,
      notional,
      expectedGross: notional * edge,
      risk: notional * DESK_TRADE_VOLATILITY * calm,
      costs: getRoundTripCosts(notional, mods),
      research: [...research].map(([analystId, amount]) => ({ analystId, amount })),
    }
  })
}

/** Trades once per market day. Other ticks change nothing. */
export function runDesk(state: GameState, mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const trades = planDesk(state, mods).filter((trade) => trade.notional > 0)
  if (trades.length === 0) return state

  let rngState = state.rngState
  const totals = new Map<AccountId, { net: number; fees: number }>()
  const results = new Map<string, Pick<StaffRecord, 'grossAlpha' | 'tradingCosts'>>()
  const credit = (id: string, grossAlpha: number, tradingCosts: number) => {
    const sum = results.get(id) ?? { grossAlpha: 0, tradingCosts: 0 }
    results.set(id, {
      grossAlpha: sum.grossAlpha + grossAlpha,
      tradingCosts: sum.tradingCosts + tradingCosts,
    })
  }

  for (const trade of trades) {
    const luck = nextGaussian(rngState)
    rngState = luck.rngState
    const gross = trade.expectedGross + trade.risk * luck.value
    const costs = trade.costs.fee + trade.costs.slippage
    const total = totals.get(trade.accountId) ?? { net: 0, fees: 0 }
    totals.set(trade.accountId, total)
    total.net += gross - costs
    total.fees += trade.costs.fee
    credit(trade.traderId, gross, costs)
    for (const { analystId, amount } of trade.research) {
      total.net += amount
      credit(analystId, amount, 0)
    }
  }

  let next: GameState = { ...state, rngState }
  for (const [accountId, { net, fees }] of totals) {
    const account = getAccount(state, accountId)
    if (account) next = setAccount(next, settle(account, net, fees))
  }
  return {
    ...next,
    staff: state.staff.map((member) => {
      const result = results.get(member.id)
      if (!result) return member
      const { record } = member
      return {
        ...member,
        record: {
          ...record,
          grossAlpha: record.grossAlpha + result.grossAlpha,
          tradingCosts: record.tradingCosts + result.tradingCosts,
        },
      }
    }),
  }
}

/** Books one day's result. A loss that cash cannot cover becomes a debt. */
function settle(account: AccountState, net: number, fees: number): AccountState {
  const { upkeep, stats } = account
  const cash = account.cash + net
  return {
    ...account,
    cash: Math.max(0, cash),
    upkeep: { ...upkeep, unpaid: upkeep.unpaid + Math.max(0, -cash) },
    stats: {
      ...stats,
      totalFees: stats.totalFees + fees,
      realizedPnl: stats.realizedPnl + net,
    },
  }
}
