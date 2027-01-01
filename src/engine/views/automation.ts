import { isFeatureOn } from '../switches'
import { getEngineer } from '../engineering'
import { findPlay, getRuleRecord, getStewardTier } from '../ruleSteward'
import type { NumberRange, RuleUnit } from '../../data/automation'
import { RULE_PRESETS, RULE_TEMPLATES, RULE_TEMPLATES_BY_ID, SIZING_MODES, TRIGGERS } from '../../data/automation'
import { MAX_AUTOMATION_RULES, MAX_RULE_COOLDOWN_TICKS, TICKS_PER_DAY } from '../../data/config'
import { REGIMES, REGIMES_BY_ID } from '../../data/regimes'
import type {
  AutomationRule,
  GameModifiers,
  GameState,
  RuleActionType,
  RuleSettings,
  RuleSizingMode,
  RuleTarget,
  RuleTry,
} from '../../types/game'
import { FIRM_ID } from '../accounts'
import { getCheckIntervalDays, planRule } from '../automation'
import { canPassOn, getRuleName, getSettingsError, isSweeping } from '../automationRule'
import { getAssetLabel, getMarket } from '../listings'
import { getModifiers } from '../modifiers'
import { compareTries, findTry, isSureResult, isUsed } from '../ruleResults'
import { canDo } from '../staffTasks'
import { getAccountName } from '../teams'
import type { RuleTargetGroups } from './choices'
import type { RuleCareView } from '../engineerView'
import { getRuleCareView } from '../engineerView'
import { findAssetOption, getAssignmentKey, getAssignmentOptions } from './choices'

/** Rules of the house. */

export type RuleStatus =
  | { kind: 'off' | 'done' | 'ready' }
  | { kind: 'cooldown'; days: number }
  | { kind: 'watching'; reading: number | null; unit: RuleUnit }
  | { kind: 'blocked'; reason: string }

export interface RuleField extends NumberRange {
  label: string
  value: number
  unit: RuleUnit
}

export interface RuleView {
  id: string
  name: string
  priority: number
  enabled: boolean
  isFirst: boolean
  isLast: boolean
  status: RuleStatus
  targetKey: string
  /** Null for rules that do not wait for a regime. */
  regimeId: string | null
  threshold: RuleField
  actionType: RuleActionType
  actions: RuleActionType[]
  sizingMode: RuleSizingMode
  sizingOptions: { mode: RuleSizingMode; label: string }[]
  /** Null when the sizing mode needs no number. */
  size: RuleField | null
  cooldown: RuleField
  runs: number
  /** With the settings of now. Null before the first order. */
  result: RuleResultView | null
  /** Other settings that were tried before, the best first. */
  earlier: RuleTryView[]
  /** What a systems engineer does with it. Null without one. */
  care: RuleCareView | null
  /** Who added it and may drop it. Null for the player's own, which no one touches. */
  staffName: string | null
  /** Nobody else changes its number. */
  isLocked: boolean
  /** Whether staff could take it over from the player. */
  canHandOver: boolean
  /** What the extra teams do with it. Null without teams, or for a rule that no chief can use. */
  teams: { isMainOnly: boolean; names: string[] } | null
}

export interface RuleStewardView {
  name: string
  on: boolean
  tier: 1 | 2 | 3
  /** Orders of staff's rules that were judged, and those that helped. */
  orders: number
  good: number
  /** Rules that the player threw out and staff leave alone. */
  vetoed: number
  log: { key: string; text: string; daysAgo: number }[]
}

/**
 * How a rule did with one set of settings. The amounts behind it say too much for the whole
 * firm, so they stay in the engine, and the screen gets only what they can really tell.
 */
export interface RuleResultView {
  /** Judged orders, and those that helped. */
  orders: number
  good: number
  /** Orders that nobody can judge yet. */
  open: number
  /** Null while it could still be luck. */
  verdict: 'helps' | 'hurts' | null
}

export interface RuleTryView extends RuleResultView {
  id: number
  /** Against the settings of now. Null while there is no clear difference. */
  against: 'better' | 'worse' | null
  settings: RuleSettings
  /** What was different from now. */
  changes: RuleChangeView[]
  /** The settings still make sense. */
  canUse: boolean
}

export type RuleChangeView =
  | { label: string; text: string }
  | { label: string; value: number; unit: RuleUnit }

export interface ExecutionView {
  key: string
  ruleName: string
  actionType: RuleActionType
  ticker: string
  shares: number
  total: number
  costs: number
  early: boolean
  /** Whose trade it was. Null for shares that nobody looked after. */
  traderName: string | null
  /** Compared with not placing it. Null until it is judged. */
  helped: boolean | null
  daysAgo: number
}

export interface AutomationTabView {
  rules: RuleView[]
  targetOptions: Record<RuleActionType, RuleTargetGroups>
  maxRules: number
  checkIntervalDays: number
  /** Waiting for a sweep rule. Null when no such rule is on. */
  dividendCash: number | null
  executions: ExecutionView[]
  /** Null without anybody who could run rules. */
  steward: RuleStewardView | null
}

const getTargetKey = (target: RuleTarget): string =>
  target.scope === 'trader' ? `trader:${target.traderId}` : getAssignmentKey(target)

/** The last list for each version of the listings, and for which traders it was made. */
const sellTargets = new WeakMap<RuleTargetGroups, { traders: string; groups: RuleTargetGroups }>()

/**
 * What a rule can trade. Selling can also be for the trades of one trader. The lists stay
 * the same until a stock or a trader joins or leaves, so they are not drawn again and again.
 */
function getTargetOptions(state: GameState): Record<RuleActionType, RuleTargetGroups> {
  const buy = getAssignmentOptions(state)
  const team = state.staff.filter((member) => canDo(member, 'trade') && member.accountId === FIRM_ID)
  const traders = team.map(({ id, name }) => `${id}:${name}`).join()
  const known = sellTargets.get(buy)
  if (known?.traders === traders) return { buy, sell: known.groups }
  const options = team.map(({ id, name }) => {
    const target: RuleTarget = { scope: 'trader', traderId: id }
    return { key: getTargetKey(target), label: name, assignment: target }
  })
  const groups = options.length > 0 ? [{ label: 'Trades of one person', options }, ...buy] : buy
  sellTargets.set(buy, { traders, groups })
  return { buy, sell: groups }
}

export const REGIME_OPTIONS = REGIMES.map(({ id, name }) => ({ id, name }))

export const TEMPLATE_OPTIONS = RULE_TEMPLATES.map(({ id, name, description }) => ({
  id,
  name,
  description,
}))

/** Sets of rules that are added together, with the names of what is in them. */
export const PRESET_OPTIONS = RULE_PRESETS.map(({ id, name, description, templates }) => ({
  id,
  name,
  description,
  rules: templates.map((templateId) => RULE_TEMPLATES_BY_ID.get(templateId)?.name ?? templateId),
}))

export const daysToTicks = (days: number) => Math.round(days * TICKS_PER_DAY)

export function getAutomationTabView(state: GameState): AutomationTabView {
  const mods = getModifiers(state)
  const { rules, log } = state.automation
  const targetOptions = getTargetOptions(state)
  return {
    rules: rules.map((rule) => getRuleView(state, rule, mods, targetOptions)),
    targetOptions,
    maxRules: MAX_AUTOMATION_RULES,
    checkIntervalDays: getCheckIntervalDays(mods),
    dividendCash: isSweeping(state, FIRM_ID) ? state.accounts.firm.sweepableDividends : null,
    steward: getStewardView(state),
    executions: log.map((entry) => ({
      key: `${entry.tick}:${entry.ruleId}:${entry.assetId}:${entry.traderName}`,
      ruleName: getRuleName(entry),
      actionType: entry.actionType,
      ticker: getAssetLabel(state, entry.assetId).ticker,
      shares: entry.shares,
      total: entry.total,
      costs: entry.costs,
      early: entry.early,
      traderName: entry.traderName ?? null,
      helped: entry.result === undefined ? null : entry.result > 0,
      daysAgo: Math.floor((state.tick - entry.tick) / TICKS_PER_DAY),
    })),
  }
}

function getStewardView(state: GameState): RuleStewardView | null {
  const person = isFeatureOn('ruleStewards') ? getEngineer(state) : undefined
  if (!person) return null
  const { rules, steward } = state.automation
  const records = rules.filter(({ staffId }) => staffId !== undefined).map(({ id }) => getRuleRecord(state, id))
  return {
    name: person.name,
    on: steward.on,
    tier: getStewardTier(person),
    orders: records.reduce((sum, { orders }) => sum + orders, 0),
    good: records.reduce((sum, { good }) => sum + good, 0),
    vetoed: steward.vetoed.length,
    log: steward.log.map(({ tick, text }, i) => ({ key: `${tick}:${i}`, text, daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY) })),
  }
}

function getResultView(state: GameState, tried: RuleTry): RuleResultView {
  const { id, orders, good, effect } = tried
  return {
    orders,
    good,
    open: state.automation.results.open.filter(({ tryId }) => tryId === id).length,
    verdict: isSureResult(tried) ? (effect > 0 ? 'helps' : 'hurts') : null,
  }
}

function getAgainst(tried: RuleTry, current: RuleTry | null): RuleTryView['against'] {
  const difference = current ? compareTries(tried, current) : 0
  return difference === 0 ? null : difference > 0 ? 'better' : 'worse'
}

/** Where old settings differ from those of now, in the words of the card. */
function getChanges(old: RuleSettings, now: RuleSettings, targets: Record<RuleActionType, RuleTargetGroups>): RuleChangeView[] {
  const trigger = TRIGGERS[old.triggerType]
  const sizing = SIZING_MODES[old.sizingMode]
  const key = getTargetKey(old.target)
  const changes: RuleChangeView[] = []
  if (old.regimeId !== now.regimeId) {
    changes.push({ label: 'When', text: REGIMES_BY_ID.get(old.regimeId ?? '')?.name ?? '' })
  }
  if (old.threshold !== now.threshold) {
    changes.push({ label: trigger.label, value: old.threshold, unit: trigger.unit })
  }
  if (old.actionType !== now.actionType) changes.push({ label: 'Action', text: getRuleName(old) })
  if (key !== getTargetKey(now.target)) {
    changes.push({ label: 'Applies to', text: findAssetOption(targets[old.actionType], key)?.label ?? 'Somebody who left' })
  }
  if (sizing.size && (old.size !== now.size || old.sizingMode !== now.sizingMode)) {
    changes.push({ label: `Size in ${sizing.labels[old.actionType]}`, value: old.size, unit: sizing.size.unit })
  }
  if (old.cooldownTicks !== now.cooldownTicks) {
    changes.push({ label: 'Cooldown', value: old.cooldownTicks / TICKS_PER_DAY, unit: 'days' })
  }
  return changes
}

function getRuleView(
  state: GameState,
  rule: AutomationRule,
  mods: GameModifiers,
  targets: Record<RuleActionType, RuleTargetGroups>,
): RuleView {
  const { results } = state.automation
  const current = findTry(results, rule)
  const earlier = results.tries
    .filter((tried) => tried.ruleId === rule.id && tried !== current && tried.orders > 0)
    .sort((a, b) => b.effect / Math.max(1, b.ticks) - a.effect / Math.max(1, a.ticks))
    .map((tried) => ({
      ...getResultView(state, tried),
      id: tried.id,
      against: getAgainst(tried, current),
      settings: tried.settings,
      changes: getChanges(tried.settings, rule, targets),
      canUse: getSettingsError(tried.settings, getMarket(state)) === null,
    }))
  const trigger = TRIGGERS[rule.triggerType]
  const sizing = SIZING_MODES[rule.sizingMode]
  return {
    id: rule.id,
    name: getRuleName(rule),
    priority: rule.priority,
    enabled: rule.enabled,
    isFirst: rule.priority === 1,
    isLast: rule.priority === state.automation.rules.length,
    status: getRuleStatus(state, rule, mods),
    targetKey: getTargetKey(rule.target),
    regimeId: rule.triggerType === 'regime' ? rule.regimeId : null,
    threshold: {
      ...trigger.threshold,
      label: trigger.label,
      value: rule.threshold,
      unit: trigger.unit,
    },
    actionType: rule.actionType,
    actions: Object.keys(trigger.names) as RuleActionType[],
    sizingMode: rule.sizingMode,
    sizingOptions: trigger.sizingModes.map((mode) => ({
      mode,
      label: SIZING_MODES[mode].labels[rule.actionType],
    })),
    size: sizing.size && { ...sizing.size, label: 'Size', value: rule.size },
    cooldown: {
      label: 'Cooldown',
      value: rule.cooldownTicks / TICKS_PER_DAY,
      unit: 'days',
      min: 0,
      max: MAX_RULE_COOLDOWN_TICKS / TICKS_PER_DAY,
      step: 1,
    },
    runs: rule.runs,
    result: current && isUsed(current, results) ? getResultView(state, current) : null,
    earlier,
    care: getRuleCareView(state, rule),
    staffName: rule.staffId === undefined ? null : (getEngineer(state)?.name ?? 'Nobody now'),
    isLocked: rule.isFixed === true,
    canHandOver: rule.staffId === undefined && isFeatureOn('ruleStewards') && getEngineer(state) !== undefined && findPlay(rule) !== undefined,
    teams: getTeamsUsing(state, rule),
  }
}

function getTeamsUsing(state: GameState, rule: AutomationRule): RuleView['teams'] {
  const { list } = state.teams
  if (list.length === 0 || !isFeatureOn('teamRules') || !canPassOn({ ...rule, isMainOnly: undefined })) return null
  const users = list.filter(({ accountId }) => state.automation.teams[accountId]?.rules[rule.id]?.on)
  return { isMainOnly: rule.isMainOnly === true, names: rule.enabled && !rule.isMainOnly ? users.map(({ accountId }) => getAccountName(state, accountId)) : [] }
}

function getRuleStatus(state: GameState, rule: AutomationRule, mods: GameModifiers): RuleStatus {
  const plan = planRule(state, rule, mods)
  switch (plan.status) {
    case 'cooldown':
      return { kind: 'cooldown', days: plan.ticksLeft / TICKS_PER_DAY }
    case 'watching':
      return { kind: 'watching', reading: plan.reading, unit: TRIGGERS[rule.triggerType].unit }
    case 'blocked':
      return { kind: 'blocked', reason: plan.reason }
    default:
      return { kind: plan.status }
  }
}
