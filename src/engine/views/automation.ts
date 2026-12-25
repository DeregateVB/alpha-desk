import type { NumberRange, RuleUnit } from '../../data/automation'
import { RULE_TEMPLATES, SIZING_MODES, TRIGGERS } from '../../data/automation'
import { MAX_AUTOMATION_RULES, MAX_RULE_COOLDOWN_TICKS, TICKS_PER_DAY } from '../../data/config'
import { REGIMES } from '../../data/regimes'
import type {
  AutomationRule,
  GameModifiers,
  GameState,
  RuleActionType,
  RuleSizingMode,
  RuleTarget,
} from '../../types/game'
import { FIRM_ID } from '../accounts'
import { getCheckIntervalDays, planRule } from '../automation'
import { getRuleName, isSweeping } from '../automationRule'
import { getAssetLabel } from '../listings'
import { getModifiers } from '../modifiers'
import { canDo } from '../staffTasks'
import type { RuleTargetGroups } from './choices'
import { getAssignmentKey, getAssignmentOptions } from './choices'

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
}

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

export const daysToTicks = (days: number) => Math.round(days * TICKS_PER_DAY)

export function getAutomationTabView(state: GameState): AutomationTabView {
  const mods = getModifiers(state)
  const { rules, log } = state.automation
  return {
    rules: rules.map((rule) => getRuleView(state, rule, mods)),
    targetOptions: getTargetOptions(state),
    maxRules: MAX_AUTOMATION_RULES,
    checkIntervalDays: getCheckIntervalDays(mods),
    dividendCash: isSweeping(state, FIRM_ID) ? state.accounts.firm.sweepableDividends : null,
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
      daysAgo: Math.floor((state.tick - entry.tick) / TICKS_PER_DAY),
    })),
  }
}

function getRuleView(state: GameState, rule: AutomationRule, mods: GameModifiers): RuleView {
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
  }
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
