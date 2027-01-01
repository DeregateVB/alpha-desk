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
import { getAccount } from './accounts'
import { getHouseRuleId, pickSettings } from './automationRule'
import { getNetYield } from './dividends'
import { getMarket } from './listings'
import { getFloat } from './supply'
import { isFeatureOn } from './switches'
import { quoteSell } from './trading'
import { getAccountWorth } from './worth'

/**
 * Whether each rule of the house helps, so that tuning it is no guess. Some time after an order
 * this file asks what would have happened without it:
 *
 * - Something bought: what it brings in now, compared with what was paid.
 * - Something sold: what it brought, compared with what the shares would bring in now.
 *
 * That is what the shares did, and only an estimate for the firm: traders make up for part of it
 * with other trades. So the screen shows no amounts, only how settings compare with each other over
 * the same time. `docs/desk.md` has the numbers.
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

/** Whether these settings have placed an order that still counts. */
export const isUsed = ({ orders, id }: RuleTry, { open }: RuleResults): boolean =>
  orders > 0 || open.some(({ tryId }) => tryId === id)

/** The try for the settings of now, started if it is new. Settings that never placed an order are forgotten first. */
function openTry(results: RuleResults, rule: AutomationRule, tick: number): { results: RuleResults; current: RuleTry } {
  const known = findTry(results, rule)
  if (known) return { results, current: known }
  const current: RuleTry = {
    id: Math.max(0, ...results.tries.map(({ id }) => id)) + 1,
    ruleId: rule.id,
    settings: pickSettings(rule),
    orders: 0,
    good: 0,
    ticks: 0,
    effect: 0,
    squares: 0,
    lastTick: tick,
  }
  const earlier = results.tries
    .filter(({ ruleId }) => ruleId === rule.id)
    .sort((a, b) => Number(isUsed(b, results)) - Number(isUsed(a, results)) || b.lastTick - a.lastTick)
    .slice(0, RULE_TRIES_KEPT - 1)
  const tries = [...results.tries.filter(({ ruleId }) => ruleId !== rule.id), current, ...earlier]
  const open = results.open.filter(({ tryId }) => tries.some(({ id }) => id === tryId))
  return { results: { tries, open }, current }
}

/** Remembers an order until it can be judged. */
export function watchOrder(state: GameState, rule: AutomationRule, entry: AutomationLogEntry): GameState {
  if (!isFeatureOn('ruleResults')) return state
  const { results, current } = openTry(state.automation.results, rule, state.tick)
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
  return setResults(state, { ...results, open: [...results.open, order] })
}

/** Counts how long each rule has been on with its settings, because a rule that trades more often also costs more. */
function countTime(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const { rules, results: before } = state.automation
  const results = rules
    .filter(({ enabled }) => enabled)
    .reduce((next, rule) => {
      const { results: opened, current } = openTry(next, rule, state.tick)
      const tries = opened.tries.map((t) =>
        t.id === current.id ? { ...t, ticks: t.ticks + TICKS_PER_DAY, lastTick: state.tick } : t,
      )
      return { ...opened, tries }
    }, before)
  return results === before ? state : setResults(state, results)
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
  const judged = results.tries.find(({ id }) => id === order.tryId)
  const [houseId, teamId] = judged?.ruleId.split('@') ?? []
  const accountId = teamId ?? state.automation.rules.find(({ id }) => id === houseId)?.accountId
  const account = accountId && getAccount(state, accountId)
  const worth = account ? getAccountWorth(state, account) : 0
  const share = worth > 0 ? result / worth : 0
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
                effect: t.effect + share,
                squares: t.squares + share * share,
              },
        ),
      },
    },
  }
}

/** Judges every order that is old enough. */
export function judgeOrders(before: GameState, _dt: number, mods: GameModifiers): GameState {
  const state = countTime(before)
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
  const kept = tries.filter((t) => getHouseRuleId(t.ruleId) !== ruleId)
  return setResults(state, {
    tries: kept,
    open: open.filter(({ tryId }) => kept.some(({ id }) => id === tryId)),
  })
}

const isClear = (difference: number, error: number): boolean => Math.abs(difference) > 2 * Math.sqrt(error)

/** Whether a result is more than luck: further from zero than twice its usual error. */
export function isSureResult({ orders, effect, squares }: RuleTry): boolean {
  return orders >= RULE_LEAST_ORDERS && isClear(effect, squares + squares / orders)
}

/**
 * Above 0 if `a` clearly did better than `b` in the same time, below 0 if worse, and 0 if nobody
 * can say yet. One more order of the usual size is added to the error of both, because settings
 * that hardly ever trade would look certain otherwise.
 */
export function compareTries(a: RuleTry, b: RuleTry): number {
  const orders = a.orders + b.orders
  if (orders < RULE_LEAST_ORDERS || a.ticks === 0 || b.ticks === 0) return 0
  const usual = (a.squares + b.squares) / orders
  const difference = a.effect / a.ticks - b.effect / b.ticks
  const error = (a.squares + usual) / a.ticks ** 2 + (b.squares + usual) / b.ticks ** 2
  return isClear(difference, error) ? Math.sign(difference) : 0
}
