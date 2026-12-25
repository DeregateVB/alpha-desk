import {
  RULE_JUDGE_DAYS,
  RULE_LEAST_ORDERS,
  RULE_TRIES_KEPT,
  TICKS_PER_DAY,
  TICKS_PER_YEAR,
} from '../data/config'
import type {
  AssetId,
  AutomationLogEntry,
  AutomationRule,
  GameModifiers,
  GameState,
  OpenRuleOrder,
  RuleResults,
  RuleSettings,
  RuleTry,
} from '../types/game'
import { pickSettings } from './automationRule'
import { getNetYield } from './dividends'
import { getMarket } from './listings'
import { getFloat } from './supply'
import { isFeatureOn } from './switches'
import { quoteSell } from './trading'

/**
 * What each rule of the house earned or cost, so that tuning it is no guess. Some time after
 * an order this file asks what would have happened without it:
 *
 * - Something bought: what it brings in now, compared with what was paid.
 * - Something sold: what it brought, compared with what the shares would bring in now.
 *
 * That is what the shares did, and only an estimate for the firm: traders make up for part of it
 * with other trades. The longer the wait, the more it exaggerates. `docs/desk.md` has the numbers.
 *
 * Results belong to the settings that placed the order. It only looks, and never trades.
 */

const isSame = (a: RuleSettings, b: RuleSettings): boolean =>
  JSON.stringify(pickSettings(a)) === JSON.stringify(pickSettings(b))

/** Null before the first order with these settings. */
export const findTry = ({ tries }: RuleResults, rule: AutomationRule): RuleTry | null =>
  tries.find(({ ruleId, settings }) => ruleId === rule.id && isSame(settings, rule)) ?? null

const setResults = (state: GameState, results: RuleResults): GameState => ({
  ...state,
  automation: { ...state.automation, results },
})

/** Remembers an order until it can be judged. */
export function watchOrder(state: GameState, rule: AutomationRule, entry: AutomationLogEntry): GameState {
  if (!isFeatureOn('ruleResults')) return state
  const { results } = state.automation
  const known = findTry(results, rule)
  const current: RuleTry = known
    ? { ...known, lastTick: state.tick }
    : {
        id: Math.max(0, ...results.tries.map(({ id }) => id)) + 1,
        ruleId: rule.id,
        settings: pickSettings(rule),
        orders: 0,
        good: 0,
        money: 0,
        result: 0,
        sumShares: 0,
        sumSquares: 0,
        lastTick: state.tick,
      }
  const own = [current, ...results.tries.filter((t) => t.ruleId === rule.id && t.id !== current.id)]
    .sort((a, b) => b.lastTick - a.lastTick)
    .slice(0, RULE_TRIES_KEPT)
  const tries = [...results.tries.filter((t) => t.ruleId !== rule.id), ...own]
  const { actionType, assetId, shares, total, traderName } = entry
  const order: OpenRuleOrder = {
    tryId: current.id,
    tick: state.tick,
    assetId,
    actionType,
    shares,
    total,
    ...(traderName !== undefined && { traderName }),
  }
  const open = [...results.open, order].filter(({ tryId }) => tries.some(({ id }) => id === tryId))
  return setResults(state, { tries, open })
}

/** What dividends add to an asset since a tick, as a factor. */
function getDividendGrowth(state: GameState, assetId: AssetId, sinceTick: number, mods: GameModifiers): number {
  const def = getMarket(state).byId.get(assetId)
  return def ? 1 + (getNetYield(def, mods) * (state.tick - sinceTick)) / TICKS_PER_YEAR : 1
}

/** Dollars that an order brought, compared with not placing it. `worth` is what the shares bring in now. */
const getResult = (order: OpenRuleOrder, worth: number): number =>
  order.actionType === 'buy' ? worth - order.total : order.total - worth

function judgeOne(state: GameState, order: OpenRuleOrder, result: number): GameState {
  const { results, log } = state.automation
  const share = order.total > 0 ? result / order.total : 0
  const judged = results.tries.find(({ id }) => id === order.tryId)
  return {
    ...state,
    automation: {
      ...state.automation,
      log: log.map((entry) =>
        entry.tick === order.tick &&
        entry.ruleId === judged?.ruleId &&
        entry.assetId === order.assetId &&
        entry.traderName === order.traderName
          ? { ...entry, result }
          : entry,
      ),
      results: {
        open: results.open.filter((other) => other !== order),
        tries: results.tries.map((t) =>
          t !== judged
            ? t
            : {
                ...t,
                orders: t.orders + 1,
                good: t.good + (result > 0 ? 1 : 0),
                money: t.money + order.total,
                result: t.result + result,
                sumShares: t.sumShares + share,
                sumSquares: t.sumSquares + share * share,
              },
        ),
      },
    },
  }
}

/** Judges every order that is old enough. */
export function judgeOrders(state: GameState, _dt: number, mods: GameModifiers): GameState {
  const { open } = state.automation.results
  if (open.length === 0) return state
  const dueTick = state.tick - RULE_JUDGE_DAYS * TICKS_PER_DAY
  let next = state
  for (const order of open) {
    if (order.tick > dueTick) continue
    const def = getMarket(state).byId.get(order.assetId)
    const price = state.assets[order.assetId]?.price ?? 0
    const sale = def ? quoteSell(price, order.shares, mods, getFloat(def)).total : 0
    const worth = sale * getDividendGrowth(state, order.assetId, order.tick, mods)
    next = judgeOne(next, order, getResult(order, worth))
  }
  return next
}

/** A stock leaves the market, and every share pays `payout`. Its orders are judged with that. */
export function judgeLeaving(state: GameState, assetId: AssetId, payout: number): GameState {
  const orders = state.automation.results.open.filter((order) => order.assetId === assetId)
  if (orders.length === 0) return state
  return orders.reduce((next, order) => judgeOne(next, order, getResult(order, order.shares * payout)), state)
}

export function forgetResults(state: GameState, ruleId: string): GameState {
  const { tries, open } = state.automation.results
  const kept = tries.filter((t) => t.ruleId !== ruleId)
  return setResults(state, {
    tries: kept,
    open: open.filter(({ tryId }) => kept.some(({ id }) => id === tryId)),
  })
}

/** Whether a result is more than luck: on average further from zero than twice its usual error. */
export function isSureResult({ orders, sumShares, sumSquares }: RuleTry): boolean {
  if (orders < RULE_LEAST_ORDERS) return false
  const mean = sumShares / orders
  const variance = Math.max(0, sumSquares / orders - mean * mean) / (orders - 1)
  return Math.abs(mean) > 2 * Math.sqrt(variance)
}
