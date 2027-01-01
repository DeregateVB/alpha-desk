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
  DeskPosition,
  GameModifiers,
  GameState,
  Holding,
  RuleTriggerType,
} from '../types/game'
import { getAccount, setAccount } from './accounts'
import { buyAsset, sellAsset } from './actions'
import { getHouseRuleId, getTeamRule, isInTarget } from './automationRule'
import { getCoverage } from './coverage'
import { closeByRule } from './desk'
import { getHouseLimit, getHouseRoom } from './houseMoney'
import { getMarket } from './listings'
import { getGoodPrice } from './goods'
import { getRegime, getRegimeForecast } from './macro'
import { getModifiers } from './modifiers'
import { isPromised } from './deals'
import { getFreeHolding } from './positions'
import { getInvestable } from './reserve'
import { forbid } from './riskOffice'
import { areRulesStopped, isHeld } from './engineering'
import { checkRuleOrder } from './ruleCare'
import { watchOrder } from './ruleResults'
import { getFloat, getSharesWithinReach } from './supply'
import { isFeatureOn } from './switches'
import { getSharesFor, quoteBuy, quoteSell } from './trading'

/**
 * The rule engine. On every check the rules run from priority 1 down. Each sees
 * the cash and holdings that the rules above it left, and an asset that one
 * rule has traded is off limits to the rest until the next check.
 */

/** Shares that a rule could trade, and whose they are. */
interface Lot {
  def: AssetDefinition
  /** What there is to sell. Undefined for something to buy. */
  held?: Holding
  /** Null when no trader looks after them. */
  position: DeskPosition | null
}

export interface RuleOrder {
  assetId: AssetId
  shares: number
  position: DeskPosition | null
}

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
      /** One when it buys. It sells everything in its reach that meets the condition. */
      orders: RuleOrder[]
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

function getLots(state: GameState, account: AccountState, { actionType, target }: AutomationRule): Lot[] {
  const covered = getMarket(state).assets.filter((def) => isInTarget(target, def))
  if (actionType === 'buy') return covered.map((def) => ({ def, position: null }))
  return covered.flatMap((def): Lot[] => {
    const free = target.scope === 'trader' ? undefined : getFreeHolding(state, account, def.id)
    const positions = state.desk.positions.filter(
      ({ accountId, assetId, traderId }) =>
        accountId === account.id &&
        !isPromised(state, { traderId, assetId }) &&
        assetId === def.id &&
        (target.scope !== 'trader' || traderId === target.traderId),
    )
    return [
      ...(free ? [{ def, held: free, position: null }] : []),
      ...positions.map((position) => ({ def, held: position, position })),
    ]
  })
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
  if (areRulesStopped(state)) return { status: 'blocked', reason: 'Stopped until the machines run again' }

  const lots = getLots(state, account, rule)
  let candidates = lots
  let early = false
  let regimeTick: number | null = null
  if (rule.triggerType === 'regime') {
    const signal = getRegimeSignal(state, rule, mods)
    if (!signal) return { status: 'watching', reading: null }
    if (signal.startTick === rule.lastRegimeTick) return { status: 'done' }
    early = signal.early
    regimeTick = signal.startTick
  } else {
    // The strongest reading goes first.
    const readings = lots
      .map((lot) => ({ lot, reading: readTrigger(state, account, rule, lot, mods) ?? -Infinity }))
      .sort((a, b) => b.reading - a.reading)
    candidates = readings.filter((r) => r.reading >= rule.threshold).map((r) => r.lot)
    if (candidates.length === 0) {
      const strongest = readings[0]?.reading ?? -Infinity
      return { status: 'watching', reading: Number.isFinite(strongest) ? strongest : null }
    }
  }

  let reason: string | null = null
  const orders: RuleOrder[] = []
  for (const lot of candidates) {
    if (claimed.has(lot.def.id)) continue
    if (isHeld(state, rule.id, lot.def.id, lot.position?.traderId ?? null)) {
      reason ??= `The program waits with ${lot.def.ticker}`
      continue
    }
    const shares = sizeOrder(state, account, rule, lot, mods)
    if (typeof shares === 'number') orders.push({ assetId: lot.def.id, shares, position: lot.position })
    else reason ??= shares
    // One purchase per check, or a rule could spend everything at once.
    if (orders.length > 0 && rule.actionType === 'buy') break
  }
  return orders.length > 0
    ? { status: 'ready', orders, early, regimeTick }
    : { status: 'blocked', reason: reason ?? 'Nothing to trade' }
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
  { def, held, position }: Lot,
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
      if (!held || held.costBasis <= 0) return null
      const gain = (quoteSell(asset.price, held.shares, mods, getFloat(def)).total / held.costBasis - 1) * 100
      return rule.triggerType === 'profit' ? gain : -gain
    }
    case 'stale':
      // Shares that nobody looks after have no day on which somebody bought them.
      if (!position || !held || quoteSell(asset.price, held.shares, mods, getFloat(def)).total >= held.costBasis) return null
      return (state.tick - position.openedTick) / TICKS_PER_DAY
    case 'coverage':
      return getCoverage(state, mods) * 100
    case 'dividends':
      return getSweepableCash(state, account)
    case 'spike':
      return def.kind === 'etf' && def.goodId ? (getGoodPrice(state, def.goodId) - 1) * 100 : null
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
  { def, held }: Lot,
  mods: GameModifiers,
): number | string {
  const price = state.assets[def.id]?.price ?? 0
  if (price <= 0) return `${def.ticker} has no price`
  return rule.actionType === 'buy'
    ? sizeBuy(state, account, rule, def, price, mods)
    : sizeSell(held?.shares ?? 0, rule, def, quoteSell(price, 1, mods).total)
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
  const available = getSharesWithinReach(state, def)
  const room = getHouseRoom(state, account)
  if (room < MIN_RULE_ORDER) {
    const limit = Math.round(getHouseLimit(state, account.id)).toLocaleString('en-US')
    return `Rules hold all they may, $${limit}, as much as your traders handle`
  }
  const { cash } = getInvestable(state, account)
  const tooLittle = (needed: number) =>
    needed <= account.cash
      ? `Not enough cash outside the reserve for ${def.ticker}`
      : `Not enough cash for ${def.ticker}`
  if (rule.sizingMode === 'shares') {
    if (rule.size > available) return `Too few ${def.ticker} left to buy. Rules stop at 25% of a company`
    const { total } = quoteBuy(price, rule.size, mods, float)
    if (total > room) return `Rules may only buy for $${Math.floor(room).toLocaleString('en-US')} more`
    return total <= cash ? rule.size : tooLittle(total)
  }
  let budget = rule.size
  if (rule.sizingMode === 'percent') budget = (cash * rule.size) / 100
  if (rule.sizingMode === 'dividends') budget = getSweepableCash(state, account)
  if (budget > cash) return tooLittle(budget)
  budget = Math.min(budget, room)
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
  const order = [...automation.rules].sort((a, b) => a.priority - b.priority).map(({ id }) => id)
  const claimed = new Set<AssetId>()
  for (const id of order) {
    const rule = next.automation.rules.find((r) => r.id === id)
    if (rule) next = runRule(next, rule, pricing, claimed)
  }
  if (!isFeatureOn('teamRules')) return next
  // Every team has shares of its own, so what one of them traded keeps nobody else from it.
  for (const { accountId } of next.teams.list) {
    const taken = new Set<AssetId>()
    for (const id of order) {
      const rule = getTeamRule(next.automation, id, accountId)
      if (rule) next = runRule(next, rule, pricing, taken)
    }
  }
  return next
}

/** Rules that sell in fear. Nobody may buy the same thing again right away. */
const KEEPS_OUT: readonly RuleTriggerType[] = ['loss', 'dip', 'stale']

/** Carries out what one rule wants, if anything, by the same ways as people do. */
function runRule(
  state: GameState,
  rule: AutomationRule,
  mods: GameModifiers,
  claimed: Set<AssetId>,
): GameState {
  const plan = planRule(state, rule, mods, claimed)
  if (plan.status !== 'ready') return state

  let isPlaced = false
  const next = plan.orders.reduce((before, order) => {
    const { state: now, isHeld: waits } = checkRuleOrder(before, rule, order, mods)
    if (waits) return now
    const done = placeOrder(now, rule, order, plan.early)
    if (done !== now) {
      claimed.add(order.assetId)
      isPlaced = true
    }
    return done
  }, state)
  if (!isPlaced) return next
  return noteRun(next, rule, { lastTriggeredTick: state.tick, lastRegimeTick: plan.regimeTick })
}

/** A rule that a chief passed on counts for their team alone. */
function noteRun(state: GameState, { id, accountId, runs }: AutomationRule, last: Pick<AutomationRule, 'lastTriggeredTick' | 'lastRegimeTick'>): GameState {
  const { automation } = state
  const houseId = getHouseRuleId(id)
  const team = houseId === id ? undefined : automation.teams[accountId]
  const known = team?.rules[houseId]
  if (team && known) {
    const passed = { ...known, lastTriggeredTick: last.lastTriggeredTick, runs: runs + 1 }
    return { ...state, automation: { ...automation, teams: { ...automation.teams, [accountId]: { ...team, rules: { ...team.rules, [houseId]: passed } } } } }
  }
  return { ...state, automation: { ...automation, rules: automation.rules.map((r) => (r.id === id ? { ...r, ...last, runs: r.runs + 1 } : r)) } }
}

function placeOrder(
  state: GameState,
  rule: AutomationRule,
  { assetId, shares, position }: RuleOrder,
  early: boolean,
): GameState {
  const before = getAccount(state, rule.accountId)
  let traded: GameState
  if (position) {
    traded = closeByRule(state, position, shares)
    if (traded !== state && KEEPS_OUT.includes(rule.triggerType)) {
      traded = forbid(traded, rule.accountId, assetId)
    }
  } else {
    const trade = rule.actionType === 'buy' ? buyAsset : sellAsset
    const result = trade(state, assetId, shares, rule.accountId)
    traded = result.ok ? result.state : state
  }
  const after = getAccount(traded, rule.accountId)
  if (traded === state || !before || !after) return state

  const total = Math.abs(after.cash - before.cash)
  const marketValue = shares * (state.assets[assetId]?.price ?? 0)
  const trader = position && state.staff.find(({ id }) => id === position.traderId)
  const entry: AutomationLogEntry = {
    tick: state.tick,
    ruleId: rule.id,
    triggerType: rule.triggerType,
    actionType: rule.actionType,
    assetId,
    shares,
    total,
    costs: Math.abs(total - marketValue),
    early,
    ...(trader && { traderName: trader.name }),
  }
  const swept = rule.sizingMode === 'dividends' ? total : 0
  const next = setAccount(traded, {
    ...after,
    sweepableDividends: Math.max(0, after.sweepableDividends - swept),
  })
  const { automation } = next
  const logged = {
    ...next,
    automation: { ...automation, log: [entry, ...automation.log].slice(0, AUTOMATION_LOG_LENGTH) },
  }
  return watchOrder(logged, rule, entry)
}
