import {
  AUTOMATION_CHECK_INTERVAL_TICKS,
  AUTOMATION_LOG_LENGTH,
  MIN_RULE_ORDER,
  TICKS_PER_DAY,
} from '../data/config'
import type {
  AccountState,
  AssetDefinition,
  AssetId,
  AutomationLogEntry,
  AutomationRule,
  GameModifiers,
  GameState,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { buyAsset, sellAsset } from './actions'
import { getMarket } from './listings'
import { getRegime, getRegimeForecast } from './macro'
import { getModifiers } from './modifiers'
import { getFreeHolding } from './positions'
import { getInvestable } from './reserve'
import { covers } from './staffMember'
import { getAvailableShares, getFloat } from './supply'
import { getSharesFor, quoteBuy, quoteSell } from './trading'

/**
 * The rule engine. On every check the rules run from priority 1 down. Each sees
 * the cash and holdings that the rules above it left, and an asset that one
 * rule has traded is off limits to the rest until the next check.
 */

export type RulePlan =
  | { status: 'off' }
  | { status: 'cooldown'; ticksLeft: number }
  /** The condition is not met. `reading` is in the unit of the threshold. */
  | { status: 'watching'; reading: number | null }
  /** A regime rule acts once per regime, and has. */
  | { status: 'done' }
  /** The condition is met, but the order cannot be placed. */
  | { status: 'blocked'; reason: string }
  | {
      status: 'ready'
      assetId: AssetId
      shares: number
      /** Ahead of a regime shift that is still in sight. */
      early: boolean
      /** Start of the regime it acts on. Null for other triggers. */
      regimeTick: number | null
    }

/** Market days on average between two checks. */
export function getCheckIntervalDays(mods: GameModifiers): number {
  return AUTOMATION_CHECK_INTERVAL_TICKS / mods.automationTickSpeedMult / TICKS_PER_DAY
}

export function getCooldownLeft(rule: AutomationRule, tick: number): number {
  if (rule.lastTriggeredTick === null) return 0
  return Math.max(0, rule.lastTriggeredTick + rule.cooldownTicks - tick)
}

/**
 * Decides what a rule would do now, without doing it. The UI shows the same plan
 * that the engine acts on.
 */
export function planRule(
  state: GameState,
  rule: AutomationRule,
  mods: GameModifiers,
  claimed: ReadonlySet<AssetId> = new Set(),
): RulePlan {
  if (!rule.enabled) return { status: 'off' }
  const ticksLeft = getCooldownLeft(rule, state.tick)
  if (ticksLeft > 0) return { status: 'cooldown', ticksLeft }
  const account = getAccount(state, rule.accountId)
  if (!account) return { status: 'blocked', reason: 'Unknown account' }

  const covered = getMarket(state).assets.filter((def) => covers(rule.target, def))
  let candidates = covered
  let early = false
  let regimeTick: number | null = null
  if (rule.triggerType === 'regime') {
    const signal = getRegimeSignal(state, rule, mods)
    if (!signal) return { status: 'watching', reading: null }
    if (signal.startTick === rule.lastRegimeTick) return { status: 'done' }
    early = signal.early
    regimeTick = signal.startTick
  } else {
    // In a sector, the asset with the strongest reading goes first.
    const readings = covered
      .map((def) => ({ def, reading: readTrigger(state, account, rule, def, mods) ?? -Infinity }))
      .sort((a, b) => b.reading - a.reading)
    candidates = readings.filter((r) => r.reading >= rule.threshold).map((r) => r.def)
    if (candidates.length === 0) {
      const strongest = readings[0]?.reading ?? -Infinity
      return { status: 'watching', reading: Number.isFinite(strongest) ? strongest : null }
    }
  }

  let reason: string | null = null
  for (const def of candidates) {
    if (claimed.has(def.id)) continue
    const order = sizeOrder(state, account, rule, def, mods)
    if (typeof order === 'number') {
      return { status: 'ready', assetId: def.id, shares: order, early, regimeTick }
    }
    reason ??= order
  }
  return { status: 'blocked', reason: reason ?? 'Nothing to trade' }
}

/**
 * The regime that a rule waits for, now or in sight. Once the next shift is in
 * sight the current regime no longer counts, so a rule that leaves a hedge at
 * the end of one downturn cannot sell the hedge just bought for the next one.
 */
function getRegimeSignal(
  state: GameState,
  rule: AutomationRule,
  mods: GameModifiers,
): { startTick: number; early: boolean } | null {
  const forecast = getRegimeForecast(state, mods)
  if (!forecast) {
    const active = getRegime(state).id === rule.regimeId
    return active ? { startTick: state.macro.startedTick, early: false } : null
  }
  const inTime = forecast.ticksLeft <= rule.threshold * TICKS_PER_DAY
  if (forecast.regime.id !== rule.regimeId || !inTime) return null
  return { startTick: state.macro.shiftTick, early: true }
}

/** What the trigger measures, in the unit of its threshold. Null if it cannot. */
function readTrigger(
  state: GameState,
  account: AccountState,
  rule: AutomationRule,
  def: AssetDefinition,
  mods: GameModifiers,
): number | null {
  const asset = state.assets[def.id]
  if (!asset) return null
  switch (rule.triggerType) {
    case 'dip':
      return (1 - asset.price / Math.max(asset.price, ...asset.history)) * 100
    case 'profit':
    case 'loss': {
      // Measured on what a sale would bring in now, so costs cannot turn a
      // profit into a loss.
      const held = getFreeHolding(state, account, def.id)
      if (!held || held.costBasis <= 0) return null
      const gain = (quoteSell(asset.price, held.shares, mods, getFloat(def)).total / held.costBasis - 1) * 100
      return rule.triggerType === 'profit' ? gain : -gain
    }
    case 'dividends':
      return getSweepableCash(state, account)
    case 'regime':
      return null
  }
}

/** Dividend cash can be spent on other things before a sweep gets to it. */
function getSweepableCash(state: GameState, account: AccountState): number {
  return Math.max(0, Math.min(account.sweepableDividends, getInvestable(state, account).cash))
}

/** Shares to trade, or the reason why no order can be placed. */
function sizeOrder(
  state: GameState,
  account: AccountState,
  rule: AutomationRule,
  def: AssetDefinition,
  mods: GameModifiers,
): number | string {
  const price = state.assets[def.id]?.price ?? 0
  if (price <= 0) return `${def.ticker} has no price`
  return rule.actionType === 'buy'
    ? sizeBuy(state, account, rule, def, price, mods)
    : sizeSell(getFreeHolding(state, account, def.id)?.shares ?? 0, rule, def, quoteSell(price, 1, mods).total)
}

function sizeBuy(
  state: GameState,
  account: AccountState,
  rule: AutomationRule,
  def: AssetDefinition,
  price: number,
  mods: GameModifiers,
): number | string {
  const float = getFloat(def)
  const available = getAvailableShares(state, def)
  const { cash } = getInvestable(state, account)
  const tooLittle = (needed: number) =>
    needed <= account.cash
      ? `Not enough cash outside the reserve for ${def.ticker}`
      : `Not enough cash for ${def.ticker}`
  if (rule.sizingMode === 'shares') {
    if (rule.size > available) return `Too few ${def.ticker} left to buy`
    const { total } = quoteBuy(price, rule.size, mods, float)
    return total <= cash ? rule.size : tooLittle(total)
  }
  let budget = rule.size
  if (rule.sizingMode === 'percent') budget = (cash * rule.size) / 100
  if (rule.sizingMode === 'dividends') budget = getSweepableCash(state, account)
  if (budget > cash) return tooLittle(budget)
  if (budget < MIN_RULE_ORDER) return `Orders start at $${MIN_RULE_ORDER}`
  // Rounded down, so the total can never pass the budget.
  const shares = Math.min(available, getSharesFor(price, budget, mods, float))
  return Math.floor(shares * 1_000) / 1_000 || `Too little cash for ${def.ticker}`
}

/** `unitProceeds` is what one share brings in after fee and slippage. */
function sizeSell(
  held: number,
  rule: AutomationRule,
  def: AssetDefinition,
  unitProceeds: number,
): number | string {
  if (held <= 0) return `You hold no ${def.ticker}`
  let shares = rule.size
  if (rule.sizingMode === 'percent') shares = (held * rule.size) / 100
  if (rule.sizingMode === 'amount') shares = rule.size / unitProceeds
  // Sells the rest too when it would be too small to sell later.
  const isRestTooSmall = (held - shares) * unitProceeds < MIN_RULE_ORDER
  return isRestTooSmall ? held : shares
}

export function runAutomation(state: GameState, _dt: number, mods: GameModifiers): GameState {
  const { automation } = state
  if (!automation.rules.some((rule) => rule.enabled)) return state

  const checkProgress = automation.checkProgress + mods.automationTickSpeedMult
  if (checkProgress < AUTOMATION_CHECK_INTERVAL_TICKS) {
    return { ...state, automation: { ...automation, checkProgress } }
  }

  let next: GameState = {
    ...state,
    automation: {
      ...automation,
      checkProgress: (checkProgress - AUTOMATION_CHECK_INTERVAL_TICKS) % AUTOMATION_CHECK_INTERVAL_TICKS,
    },
  }
  // The actions price orders with fresh modifiers, because morale may have moved
  // since the tick began. Sizing has to use the same ones.
  const pricing = getModifiers(state)
  const claimed = new Set<AssetId>()
  for (const { id } of [...automation.rules].sort((a, b) => a.priority - b.priority)) {
    next = runRule(next, id, pricing, claimed)
  }
  return next
}

/** Places the order of one rule, if it has one, by the same way as the player. */
function runRule(
  state: GameState,
  ruleId: string,
  mods: GameModifiers,
  claimed: Set<AssetId>,
): GameState {
  const rule = state.automation.rules.find((r) => r.id === ruleId)
  if (!rule) return state
  const plan = planRule(state, rule, mods, claimed)
  if (plan.status !== 'ready') return state

  const { assetId, shares, early, regimeTick } = plan
  const trade = rule.actionType === 'buy' ? buyAsset : sellAsset
  const before = getAccount(state, rule.accountId)
  const result = trade(state, assetId, shares, rule.accountId)
  const after = result.ok && getAccount(result.state, rule.accountId)
  if (!result.ok || !before || !after) return state
  claimed.add(assetId)

  const total = Math.abs(after.cash - before.cash)
  const marketValue = shares * (state.assets[assetId]?.price ?? 0)
  const entry: AutomationLogEntry = {
    tick: state.tick,
    ruleId,
    triggerType: rule.triggerType,
    actionType: rule.actionType,
    assetId,
    shares,
    total,
    costs: Math.abs(total - marketValue),
    early,
  }
  const { automation } = result.state
  const swept = rule.sizingMode === 'dividends' ? total : 0
  const next = setAccount(result.state, {
    ...after,
    sweepableDividends: Math.max(0, after.sweepableDividends - swept),
  })
  return {
    ...next,
    automation: {
      ...automation,
      log: [entry, ...automation.log].slice(0, AUTOMATION_LOG_LENGTH),
      rules: automation.rules.map((r) =>
        r.id === ruleId
          ? {
              ...r,
              lastTriggeredTick: state.tick,
              lastRegimeTick: regimeTick,
              runs: r.runs + 1,
            }
          : r,
      ),
    },
  }
}
