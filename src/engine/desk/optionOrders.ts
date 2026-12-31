import { getCreditDoubt } from '../credit'
import {
  DESK_HORIZON_DAYS,
  DESK_HURDLE,
  DESK_JUDGMENT_SCALE,
  MIN_DESK_ORDER,
  MAX_SKILL,
  OPTION_DAYS,
  OPTION_LIMITS,
  OPTION_MIN_MOVE,
  OPTION_MOST_PAID,
  OPTION_SIZE,
  OPTION_SUSPICION,
  RUN_GAIN,
  TICKS_PER_DAY,
} from '../../data/config'
import type { AccountId, AssetId, GameState, OptionContract, OptionKind, StaffMember, TradeThought } from '../../types/game'
import { hasAbility } from '../abilities'
import { FIRM_ID, getAccount, setAccount } from '../accounts'
import { getOwed } from '../fund'
import { getBorrowShare, getHedgeRoom, isSqueeze } from '../shorting'
import { SQUEEZE } from '../../data/shorting'
import { getMarket } from '../listings'
import { getModifiers } from '../modifiers'
import { getSize } from '../opinions'
import {
  getAskPrice,
  getContracts,
  getContractsOf,
  getContractWorth,
  getDaysLeft,
  getExpectedPayout,
  getOptionsUse,
  getSellerView,
  getSpread,
  getSwing,
} from '../options'
import { getInvestable } from '../reserve'
import { getRoomReader, isStopped } from '../riskOffice'
import { getDoubtToStudy } from '../secondThoughts'
import { getSharesWithinReach } from '../supply'
import { isFeatureOn } from '../switches'
import { getWatchlist } from '../watchlist'
import { getAccountWorth } from '../worth'
import { creditTrade, logTrade } from './orders'
import type { Order, OrderSource } from './trader'
import { EXPIRED, SQUEEZED, formOpinion, getOwnReason, getSlip, HUNCH, priceOf, SPENT } from './trader'

/**
 * Calls and puts at the desk: when a trader wants one, what it may cost, and how it is paid. They
 * choose with the same opinions and the same `decide` as about shares, so whoever judges a stock
 * badly loses more here, and never more than the premium.
 */

const KINDS: readonly OptionKind[] = ['call', 'put']
const signOf = (kind: OptionKind): 1 | -1 => (kind === 'call' ? 1 : -1)

/** Only with the money of the firm. Clients, teams and the fund have no rules for it yet. */
export const mayTradeOptions = (state: GameState, trader: StaffMember): boolean =>
  isFeatureOn('options') && state.options !== null && trader.accountId === FIRM_ID && hasAbility(trader, 'tradesOptions')

export const findOptionPurchases: OrderSource = (view) => {
  const { state, trader, account, budget, mods } = view
  if (!mayTradeOptions(state, trader) || account.upkeep.unpaid > 0 || getOwed(state, account.id) > 0) return []
  const worth = getAccountWorth(state, account)
  const use = getOptionsUse(state, trader)
  const collateral = OPTION_LIMITS.collateral * worth - use.collateral
  const slip = getSlip(trader, 1, mods)
  const free = Math.min(
    getInvestable(state, account).cash / (1 + slip),
    budget.limit - budget.invested,
    OPTION_LIMITS.firm * worth - use.premiums,
    OPTION_LIMITS.trader * budget.limit - use.ofTrader,
  )
  if (free < MIN_DESK_ORDER || collateral <= 0) return []
  const owned = new Set(getContractsOf(state, trader).map(({ assetId }) => assetId))
  const getRoom = getRoomReader(state, account.id)
  return getWatchlist(state, trader).flatMap((def) => {
    const kinds = KINDS.filter((kind) => !view.isAsked || view.isAsked(def, 'buy', kind))
    const asset = state.assets[def.id]
    if (kinds.length === 0 || owned.has(def.id) || !asset) return []
    const { insight, outlook, opinion, alone } = formOpinion(view, def)
    return kinds.flatMap((kind) => {
      const sign = signOf(kind)
      const move = sign * opinion.believed
      // A bet on a fall pays for borrowed shares, and looks worse to the able where they are squeezed.
      const borrow = sign < 0 ? getBorrowShare(state, def) : 0
      const squeeze = sign < 0 && isSqueeze(state, def) ? SQUEEZE.doubt * Math.min(1, insight.skill / MAX_SKILL) : 0
      // What they study already stays in the choice, so that they can also leave it.
      if (!view.isStudied && move < OPTION_MIN_MOVE) return []
      if (kind === 'call' && isStopped(state, account.id, def.id)) return []
      const { price } = asset
      const swing = getSwing(asset)
      const growth = getSellerView(outlook.expected)
      const ask = getAskPrice(kind, price, price, swing, OPTION_DAYS, growth)
      const amount = Math.min(
        free,
        budget.limit * OPTION_SIZE * getSize({ ...opinion, believed: move }) * (sign < 0 ? getHedgeRoom(state, def, insight.skill) : 1),
        OPTION_LIMITS.company * worth - use.ofAsset(def.id),
        getRoom(def),
      )
      const units = Math.floor(Math.min(amount / ask, collateral / (price * OPTION_MOST_PAID), getSharesWithinReach(state, def)))
      const premium = units * ask
      if (!(units >= 1) || premium < MIN_DESK_ORDER) return []
      const spread = getSpread(swing, OPTION_DAYS)
      const hedgeCosts = units * price * (borrow + squeeze)
      const toWorth = (expected: number) => units * getExpectedPayout(kind, price * (1 + expected), price, spread) - premium * (1 + DESK_HURDLE) - hedgeCosts
      // A bet against what the seller expects looks cheap. The better somebody is, the less they trust that.
      const suspicion = sign * growth < 0 ? (OPTION_SUSPICION * insight.skill) / MAX_SKILL : 0
      const think = (believed: number) => toWorth(sign * (believed - growth) > 0 ? believed + (growth - believed) * suspicion : believed)
      const doubt = (view.isStudied ? 0 : sign * getDoubtToStudy(state, trader, def)) + (sign > 0 ? getCreditDoubt(state, trader, def) : 0)
      return {
        choice: {
          order: { kind: 'open', def, option: kind, strike: price, units, premium, swing, growth, research: insight.research },
          reason: getOwnReason(view, def, opinion, sign, HUNCH),
        },
        value: toWorth(outlook.expected),
        belief: {
          estimate: think(opinion.believed - doubt),
          tempted: think(opinion.believed) - think(opinion.believed - opinion.tempted),
          alone: think(alone.believed - doubt),
        },
        leans: { bold: 1 },
        scale: premium * DESK_JUDGMENT_SCALE,
        skill: insight.skill,
        alone: insight.alone,
      }
    })
  })
}

/** Gives one back before its end, if it is worth less to them than the seller pays. */
export const findOptionSales: OrderSource = (view) => {
  const { state, trader, mods } = view
  const { byId } = getMarket(state)
  return getContractsOf(state, trader).flatMap((contract) => {
    const { kind, strike, swing, units, premium } = contract
    const def = byId.get(contract.assetId)
    if (!def || (view.isAsked && !view.isAsked(def, 'sell', kind))) return []
    const { insight, outlook, opinion, alone } = formOpinion(view, def)
    const days = getDaysLeft(state, contract)
    const amount = getContractWorth(state, contract)
    const costs = getSlip(trader, amount, mods)
    const spread = getSpread(swing, days)
    const keep = (expected: number) =>
      units * getExpectedPayout(kind, priceOf(state, def.id) * (1 + (expected * days) / DESK_HORIZON_DAYS), strike, spread)
    // Keeping a put costs the borrowed shares for the rest of its term, and in a squeeze the able get out.
    const isPut = kind === 'put'
    const squeeze = isPut && isSqueeze(state, def) ? SQUEEZE.exit * amount * Math.min(1, insight.skill / MAX_SKILL) : 0
    const hedge = squeeze + (isPut ? units * priceOf(state, def.id) * getBorrowShare(state, def, days) : 0)
    const toWorth = (expected: number) => amount - costs - keep(expected) + hedge
    const reason = squeeze > 0 ? SQUEEZED : getOwnReason(view, def, opinion, -signOf(kind), SPENT)
    return {
      choice: { order: { kind: 'close', contract, research: insight.research }, reason },
      value: toWorth(outlook.expected),
      belief: {
        estimate: toWorth(opinion.believed),
        tempted: toWorth(opinion.believed) - toWorth(opinion.believed - opinion.tempted),
        alone: toWorth(alone.believed),
      },
      leans: { hold: -1, run: -Math.min(1, Math.max(0, amount / premium - 1) / RUN_GAIN) },
      scale: amount * DESK_JUDGMENT_SCALE,
      skill: insight.skill,
      alone: insight.alone,
    }
  })
}

// Carrying it out ---------------------------------------------------------------------------

type OpenOrder = Extract<Order, { kind: 'open' }>

/** The premium goes to the seller at once. Nothing happens if the account cannot pay it. */
export function openContract(state: GameState, trader: StaffMember, order: OpenOrder, reason: string, thought?: TradeThought): GameState {
  const { def, option, strike, units, premium, swing, growth, research } = order
  const account = getAccount(state, trader.accountId)
  const { options } = state
  const costs = getSlip(trader, premium, getModifiers(state))
  if (!account || !options || !(premium > 0) || account.cash < premium + costs) return state
  const contract: OptionContract = {
    id: options.nextId,
    kind: option,
    traderId: trader.id,
    accountId: account.id,
    assetId: def.id,
    strike,
    units,
    premium,
    costs,
    swing,
    growth,
    openedTick: state.tick,
    endsTick: state.tick + OPTION_DAYS * TICKS_PER_DAY,
    research: research && { analystId: research.analystId, share: research.share },
    ...(thought && { thought }),
  }
  const paid = setAccount(state, { ...account, cash: account.cash - premium - costs })
  const next: GameState = {
    ...paid,
    options: { contracts: [...options.contracts, contract], nextId: options.nextId + 1, seller: { ...options.seller, premiums: options.seller.premiums + premium } },
  }
  return logTrade(next, trader, { assetId: def.id, actionType: 'buy', option, shares: units, total: premium + costs, reason, profit: null, parts: [], ...(thought && { thought }) })
}

/** Takes a contract out and pays what the seller owes for it. Nobody has to be there for that. */
export function closeContract(state: GameState, contract: OptionContract, payout: number, reason: string, thought?: TradeThought): GameState {
  const account = getAccount(state, contract.accountId)
  const { options } = state
  if (!options?.contracts.includes(contract)) return state
  const trader = state.staff.find(({ id }) => id === contract.traderId)
  // Whoever lets it run out has nothing left to do wrong.
  const slip = trader && reason !== EXPIRED ? getSlip(trader, payout, getModifiers(state)) : 0
  const owed = Math.min(contract.borrowOwed ?? 0, Math.max(0, payout - slip))
  const borrowCost = (contract.borrowPaid ?? 0) + owed
  const costs = contract.costs + slip + borrowCost
  const gross = payout - contract.premium
  const without: GameState = {
    ...state,
    options: {
      ...options,
      contracts: options.contracts.filter((other) => other !== contract),
      seller: { ...options.seller, payouts: options.seller.payouts + payout, ...(owed > 0 && { borrow: (options.seller.borrow ?? 0) + owed }) },
    },
  }
  if (!account) return without
  const paid = setAccount(without, {
    ...account,
    cash: account.cash + payout - slip - owed,
    stats: { ...account.stats, realizedPnl: account.stats.realizedPnl + gross - costs },
  })
  if (!trader) return paid
  const { assetId, kind, units, thought: opened, openedTick } = contract
  const { state: credited, parts } = creditTrade(state, paid, trader, contract, gross, costs)
  return logTrade(credited, trader, {
    assetId,
    actionType: 'sell',
    option: kind,
    shares: units,
    total: payout - slip - owed,
    ...(borrowCost > 0 && { borrowCost }),
    reason,
    profit: gross - costs,
    parts,
    costs,
    ...(thought && { thought }),
    ...(opened && { opened: { ...opened, tick: openedTick } }),
  })
}

/** Ends every contract whose time is up. */
export function settleOptions(state: GameState): GameState {
  if (!getContracts(state).some(({ endsTick }) => endsTick <= state.tick)) return state
  return getContracts(state)
    .filter(({ endsTick }) => endsTick <= state.tick)
    .reduce((next, contract) => closeContract(next, contract, getContractWorth(next, contract), EXPIRED), state)
}

/** The same at once for a stock that leaves the market, at the price that its shares are paid out with. */
export const settleOptionsOn = (state: GameState, assetId: AssetId, getPrice: (accountId: AccountId) => number): GameState =>
  getContracts(state)
    .filter((contract) => contract.assetId === assetId)
    .reduce((next, contract) => {
      const price = getPrice(contract.accountId)
      const asset = next.assets[assetId]
      const seen = asset ? { ...next, assets: { ...next.assets, [assetId]: { ...asset, price } } } : next
      return closeContract(next, contract, getContractWorth(seen, { ...contract, endsTick: next.tick }), EXPIRED)
    }, state)
