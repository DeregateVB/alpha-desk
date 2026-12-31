import { getCreditDoubt } from '../credit'
import { getMandateDoubt } from '../mandates'
import {
  ADD_MIN_GAIN,
  ADD_MOST,
  AWAY_SIZE,
  COMEBACK_LOSS,
  DESK_HURDLE,
  DESK_HYPE_SCALE,
  DESK_JUDGMENT_SCALE,
  LEANING_STRENGTH,
  MIN_DESK_ORDER,
  QUIET_EASE,
  QUIET_SIZE,
  RUN_GAIN,
  SWAP_FREE_SHARE,
  SWAP_TRUST,
} from '../../data/config'
import type { AssetDefinition, DeskPosition, StaffMember } from '../../types/game'
import { FIRM_ID } from '../accounts'
import { hasAbility } from '../abilities'
import { isTradedBy } from '../automationRule'
import type { Option } from '../decision'
import { getOwed } from '../fund'
import { getDrive } from '../lifeGoals'
import { getMarket } from '../listings'
import type { Market } from '../listings'
import { getMemoryLeans } from '../memories'
import { getCrowdDoubt, getPeerDoubt } from '../peers'
import { getFreeHolding } from '../positions'
import { getNature } from '../person'
import { getInvestable } from '../reserve'
import { getRoomReader, isStopped } from '../riskOffice'
import { getDoubtToBuy, getDoubtToSell, getDoubtToStudy, getRestless } from '../secondThoughts'
import { covers } from '../staffMember'
import { getFloat, getSharesWithinReach } from '../supply'
import { getIncomeLean, getTasteLeans } from '../tastes'
import { getRoundTripCosts, getSharesFor, quoteSell } from '../trading'
import { getMostAway, getTodaysList, getWatchlist } from '../watchlist'
import { findOptionPurchases, findOptionSales } from './optionOrders'
import { getSkipCode, type SkipCode } from './passes'
import type { OrderPlan, OrderSource, TraderView } from './trader'
import {
  formOpinion,
  getOwnReason,
  getPositionShare,
  getSlip,
  getSubject,
  getWantedMoney,
  HUNCH,
  HYPE,
  LEFTOVER,
  LET_GO,
  PAYOUT,
  priceOf,
  REASSIGNED,
  SPENT,
  SWAPPED,
} from './trader'

/** What a trader could do now. A new thing, such as selling short, is one more entry in `ORDER_SOURCES`. */

/** How far a price has run away from its usual level. The trap of the same name knows it already. */
const getMove = (view: TraderView, def: AssetDefinition): number =>
  (view.getTraps(def).find(({ id }) => id === HYPE)?.value ?? 0) / DESK_HYPE_SCALE

/** What makes them hesitate to buy. What they have left before only counts until they look closer. */
const getDoubt = ({ state, trader, isStudied }: TraderView, def: AssetDefinition): number =>
  getDoubtToBuy(state, trader, def) + (isStudied ? 0 : getDoubtToStudy(state, trader, def)) + getPeerDoubt(state, trader, def) + getCrowdDoubt(state, def, trader) + getCreditDoubt(state, trader, def) + getMandateDoubt(state, trader, def)

/** Which doubt it was, for tools. */
function nameDoubt({ state, trader }: TraderView, def: AssetDefinition, code: SkipCode, left: number): SkipCode {
  if (code !== 'doubt') return code
  if (left + getCrowdDoubt(state, def, trader) > 0) return 'crowded'
  return left + getPeerDoubt(state, trader, def) > 0 ? 'peers' : code
}

/** Opens a position in anything the trader follows and does not hold yet. A few people also add to one that is winning. */
const findPurchases: OrderSource = (view) => {
  const { state, mods, trader, account, positions, budget } = view
  // Wages and investors who leave come before new shares.
  if (account.upkeep.unpaid > 0 || getOwed(state, account.id) > 0) {
    view.note?.({ side: 'buy', assetId: null, code: 'owes' })
    return []
  }
  const covered = getWatchlist(state, trader)
  const positionShare = getPositionShare(trader, covered.filter((def) => covers(trader.assignment, def)).length)
  // What a clumsy order costs has to be there as well, or the last cash would buy without it.
  const cash = getInvestable(state, account).cash / (1 + getSlip(trader, 1, mods))
  const free = Math.min(budget.limit - budget.invested, cash)
  if (free < MIN_DESK_ORDER) {
    view.note?.({ side: 'buy', assetId: null, code: budget.limit - budget.invested < MIN_DESK_ORDER ? 'budgetFull' : 'noCash' })
    return []
  }
  const getRoom = getRoomReader(state, account.id)
  const nature = getNature(trader)
  // Whoever has found nothing for long gives up a part of the hurdle and of their caution.
  const ease = QUIET_EASE * getRestless(state, trader.id, 1 - budget.invested / budget.limit)
  const caution = ease > 0 ? Math.max(0, -(getDrive(state, trader).bold ?? 0)) * LEANING_STRENGTH * DESK_JUDGMENT_SCALE : 0
  const isAwayFull = positions.filter(({ isAway }) => isAway).length >= getMostAway(trader)
  const canAdd = hasAbility(trader, 'addsToWinners')
  const isByModel = hasAbility(trader, 'byModel')

  // Whoever studies something keeps it in sight, whatever else is on the screens today.
  const seen = view.isAsked ? covered : getTodaysList(state, trader, covered)
  return seen.flatMap((def) => {
    if (view.isAsked && !view.isAsked(def, 'buy')) return []
    const skip = (code: SkipCode): [] => {
      view.note?.({ side: 'buy', assetId: def.id, code })
      return []
    }
    const own = positions.find((position) => position.assetId === def.id)
    if (own && !(canAdd && getGain(own, own.shares * priceOf(state, def.id)) >= ADD_MIN_GAIN)) return skip('owned')
    if (isStopped(state, account.id, def.id)) return skip('stopped')
    const isAway = !covers(trader.assignment, def)
    if (isAway && !own && isAwayFull) return skip('budgetFull')
    const price = priceOf(state, def.id)
    const { insight, outlook, opinion, alone } = formOpinion(view, def)
    const doubt = getDoubt(view, def)
    // A trade that they would leave on any other day, so only a small one.
    const isSettling = ease > 0 && !own && opinion.believed - doubt <= DESK_HURDLE + caution
    const bar = isSettling ? DESK_HURDLE * (1 - ease) : DESK_HURDLE
    const wanted = getWantedMoney(view, opinion, positionShare) * (isSettling ? QUIET_SIZE : 1) * (isAway ? AWAY_SIZE : 1)
    // What is in it already counts, so nobody adds without end.
    const left = own ? wanted * ADD_MOST - own.shares * price : wanted
    const room = getRoom(def)
    const allowed = Math.min(left, free, room)
    if (allowed < MIN_DESK_ORDER) return skip(room < MIN_DESK_ORDER ? 'riskLimit' : 'tooSmall')
    const shares = Math.floor(
      Math.min(getSharesWithinReach(state, def), getSharesFor(price, allowed, mods, getFloat(def))),
    )
    if (!Number.isFinite(shares) || shares < 1) return skip('noShares')
    const amount = shares * price
    const { fee, slippage } = getRoundTripCosts(amount, mods)
    const toWorth = (move: number) => amount * (move - bar) - fee - slippage
    if (view.note) {
      // Whole shares and fees make every order a little smaller, which is no cut.
      const cut = amount + price < 0.95 * allowed ? 'supply' : allowed >= left ? undefined : room < free ? 'risk' : 'money'
      const code = getSkipCode(opinion.believed - bar, opinion.believed - doubt - bar, toWorth(opinion.believed - doubt))
      view.note({ side: 'buy', assetId: def.id, code: nameDoubt(view, def, code, opinion.believed - doubt - bar), ...(cut && { cut }) })
    }
    return {
      choice: {
        order: { kind: 'buy', def, shares, research: insight.research, ...(isSettling && { bar }), ...(isAway && { isAway }) },
        reason: getOwnReason(view, def, opinion, 1, HUNCH),
      },
      value: toWorth(outlook.expected),
      belief: {
        estimate: toWorth(opinion.believed - doubt),
        tempted: amount * opinion.tempted,
        alone: toWorth(alone.believed - doubt),
      },
      leans: { bold: isSettling ? 1 - ease : 1, ...getTasteLeans(state, nature, def, getMove(view, def)), ...(isByModel ? {} : getMemoryLeans(state, trader, def, 1)) },
      scale: amount * DESK_JUDGMENT_SCALE,
      skill: insight.skill,
      alone: insight.alone,
    }
  })
}

/** What a trade has to beat: idle money, or a better idea that there is no money left for. */
interface Bar {
  /** What the trader thinks. */
  believed: number
  /** What is true. */
  expected: number
}

function getBar(view: TraderView): Bar {
  const { state, trader, account, budget, positions } = view
  const usual = { believed: DESK_HURDLE, expected: DESK_HURDLE }
  const free = Math.min(budget.limit - budget.invested, getInvestable(state, account).cash)
  if (free > budget.limit * SWAP_FREE_SHARE) return usual
  const best = getTodaysList(state, trader, getWatchlist(state, trader)).reduce((most, def) => {
    if (positions.some(({ assetId }) => assetId === def.id) || isStopped(state, account.id, def.id)) return most
    const believed = formOpinion(view, def).opinion.believed - getDoubt(view, def)
    return believed > most.believed ? { believed, expected: view.getOutlook(def).expected } : most
  }, usual)
  // Only a part of it, because the better idea may be gone by then.
  const raise = (move: number) => DESK_HURDLE + SWAP_TRUST * (move - DESK_HURDLE)
  return { believed: raise(best.believed), expected: raise(best.expected) }
}

/** What a trade has won so far, as a share of what it cost. */
const getGain = ({ costBasis }: DeskPosition, amount: number): number => (costBasis > 0 ? amount / costBasis - 1 : 0)

/** From 0 to 1: how much a trade has won, for people who take gains early or let them run. */
const getWin = (position: DeskPosition, amount: number): number => Math.min(1, Math.max(0, getGain(position, amount)) / RUN_GAIN)

/** From 0 to 1: how much a trade has fallen, for people who take that to heart. */
const getLoss = ({ costBasis }: DeskPosition, amount: number): number =>
  costBasis > 0 ? Math.min(1, Math.max(0, 1 - amount / costBasis) / COMEBACK_LOSS) : 0

/** Closes a position that is no longer worth its money. */
const findSales: OrderSource = (view) => getSales(view, (def, position) => getDoubtToSell(view.state, view.trader, def, position))

function getSales(view: TraderView, getDoubt: (def: AssetDefinition, position: DeskPosition) => number): Option<OrderPlan>[] {
  const { state, mods, isAsked } = view
  const { byId } = getMarket(state)
  const positions = isAsked
    ? view.positions.filter(({ assetId }) => {
        const def = byId.get(assetId)
        return def && isAsked(def, 'sell')
      })
    : view.positions
  if (positions.length === 0) return []
  const usual = getBar(view)
  const isByModel = hasAbility(view.trader, 'byModel')
  const likesIncome = !!getNature(view.trader).income
  return positions.flatMap((position) => {
    const def = byId.get(position.assetId)
    if (!def) return []
    const amount = position.shares * priceOf(state, def.id)
    const { insight, outlook, opinion, alone } = formOpinion(view, def)
    const doubt = getDoubt(def, position)
    const costs =
      amount - quoteSell(priceOf(state, def.id), position.shares, mods, getFloat(def)).total
    // With no better idea, whoever sells what they still like only lets it go.
    const isLiked = opinion.believed >= (position.bar ?? DESK_HURDLE)
    // Whoever settled for less does not regret it at once, but still leaves for a better idea.
    const bar = position.bar !== undefined && usual.believed <= DESK_HURDLE ? { believed: position.bar, expected: position.bar } : usual
    const isSwap = isLiked && bar.believed > opinion.believed
    const lead = bar.believed - opinion.believed
    view.note?.({ side: 'sell', assetId: def.id, code: getSkipCode(lead, lead - doubt, amount * (lead - doubt) - costs) })
    return {
      choice: {
        order: { kind: 'sell', position, research: insight.research },
        reason: isSwap ? SWAPPED : isLiked ? LET_GO : getOwnReason(view, def, opinion, -1, SPENT),
      },
      value: amount * (bar.expected - outlook.expected) - costs,
      belief: {
        estimate: amount * (bar.believed - opinion.believed - doubt) - costs,
        tempted: -amount * opinion.tempted,
        alone: amount * (bar.believed - alone.believed - doubt) - costs,
      },
      leans: { hold: -1, run: -getWin(position, amount), ...(likesIncome && { income: -getIncomeLean(def) }), ...(isByModel ? {} : { comeback: -getLoss(position, amount), ...getMemoryLeans(state, view.trader, def, -1) }) },
      scale: amount * DESK_JUDGMENT_SCALE,
      skill: insight.skill,
      alone: insight.alone,
    }
  })
}

/**
 * Sells shares of the firm that nobody looks after: those of people who left, reinvested
 * dividends, and what players of older versions bought themselves. What an automation rule
 * trades is left to the rule. It is nobody's focus, so everybody may do it.
 */
const findLeftovers: OrderSource = (view) => {
  const { state, account, trader } = view
  // Whoever is on loan or in the fund has other money to look after.
  if (account.id !== FIRM_ID) return []
  const leftovers = Object.keys(account.holdings).flatMap((assetId): DeskPosition[] => {
    const def = getMarket(state).byId.get(assetId)
    if (!def || (view.isAsked && !view.isAsked(def, 'sell'))) return []
    const free = getFreeHolding(state, account, assetId)
    if (!free) return []
    if (free.shares * priceOf(state, assetId) < MIN_DESK_ORDER) return []
    if (state.automation.rules.some((rule) => isTradedBy(rule, account.id, def))) return []
    const { shares, costBasis } = free
    return [
      {
        traderId: trader.id,
        accountId: account.id,
        assetId,
        shares,
        costBasis,
        costs: 0,
        openedTick: state.tick,
        research: null,
      },
    ]
  })
  return getSales({ ...view, positions: leftovers, note: undefined }, () => 0).map((option) => ({
    ...option,
    choice: { ...option.choice, reason: LEFTOVER },
  }))
}

/** Short selling or adding to a position would each be one more entry. */
const ORDER_SOURCES: readonly OrderSource[] = [findPurchases, findSales, findLeftovers, findOptionPurchases, findOptionSales]

/** Shares of a trader's new assignment come first, so the old ones have to go. */
export function findReassigned(
  trader: StaffMember,
  positions: readonly DeskPosition[],
  { byId }: Market,
): OrderPlan | null {
  const position = positions.find(({ assetId, isAway }) => {
    const def = byId.get(assetId)
    return def && !isAway && !covers(trader.assignment, def)
  })
  return position ? { order: { kind: 'sell', position }, reason: REASSIGNED } : null
}

export function findPayoutSales(view: TraderView): Option<OrderPlan>[] {
  // The same for all of them, so that keeping everything is never the best choice.
  const pressure = view.positions.reduce(
    (sum, { assetId, shares }) => sum + shares * priceOf(view.state, assetId),
    0,
  )
  return getSales(view, () => 0).map(({ choice, value, belief, ...rest }) => ({
    ...rest,
    choice: { ...choice, reason: PAYOUT },
    value: value + pressure,
    ...(belief && { belief: { ...belief, estimate: belief.estimate + pressure, alone: belief.alone + pressure } }),
  }))
}

export const findOrders: OrderSource = (view) => ORDER_SOURCES.flatMap((source) => source(view))

/** Nothing but this one thing, which they have studied. */
export const findOnly =
  (wanted: ReturnType<typeof getSubject>): OrderSource =>
  (view) =>
    findOrders({ ...view, isStudied: true, isAsked: ({ id }, action, option) => id === wanted.assetId && action === wanted.action && option === wanted.option })
      .map((option) => ({ ...option, isKnown: true }))
