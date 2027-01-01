import { SIZING_MODES, TRIGGERS } from '../data/automation'
import { MAX_RULE_COOLDOWN_TICKS } from '../data/config'
import { REGIMES_BY_ID } from '../data/regimes'
import type { AccountId, AssetDefinition, AutomationRule, AutomationState, GameState, RuleSettings, RuleTarget, RuleTriggerType, TeamRule } from '../types/game'
import { FIRM_ID } from './accounts'
import type { Market } from './listings'
import { createSteward } from './ruleSteward'
import { covers, isValidAssignment } from './staffMember'

/** Facts about one rule, shared by the actions, saves and the UI. */

export function createAutomationState(seed = 0): AutomationState {
  return { rules: [], log: [], checkProgress: 0, results: { tries: [], open: [] }, steward: createSteward(seed), teams: {} }
}

/** A rule that a chief passed on to an extra team has the id of the house rule and the account of the team. */
export const getTeamRuleId = (ruleId: string, accountId: AccountId): string => `${ruleId}@${accountId}`
export const getHouseRuleId = (ruleId: string): string => ruleId.split('@')[0] ?? ruleId

/** Only what sells from everybody's trades. Hedges are bought once, with the money of the firm, and whoever one trader is stays in the main team. */
export const canPassOn = ({ actionType, accountId, triggerType, target, isMainOnly }: AutomationRule): boolean =>
  actionType === 'sell' && accountId === FIRM_ID && triggerType !== 'regime' && target.scope !== 'trader' && !isMainOnly

/** The rule as it runs in an extra team. Null unless its chief passed it on. */
export function getTeamRule({ rules, teams }: Pick<AutomationState, 'rules' | 'teams'>, ruleId: string, accountId: AccountId): AutomationRule | null {
  const rule = rules.find(({ id }) => id === ruleId)
  const passed = teams[accountId]?.rules[ruleId]
  return rule && passed?.on && rule.enabled && canPassOn(rule) ? toTeamRule(rule, accountId, passed) : null
}

export const toTeamRule = ({ staffId: _staff, play: _play, sinceTick: _since, ...rule }: AutomationRule, accountId: AccountId, { lastTriggeredTick, runs }: Pick<TeamRule, 'lastTriggeredTick' | 'runs'>): AutomationRule => ({
  ...rule,
  id: getTeamRuleId(rule.id, accountId),
  accountId,
  lastTriggeredTick,
  runs,
})

/** Triggers that spend dividend cash. */
export const SWEEPS: readonly RuleTriggerType[] = ['dividends', 'coverage']

/** Whether an active rule of this account invests its dividend cash. */
export const isSweeping = (state: GameState, accountId: AccountId): boolean =>
  state.automation.rules.some(
    (rule) => rule.enabled && SWEEPS.includes(rule.triggerType) && rule.accountId === accountId,
  )

/** Whether a rule may touch an asset. For a trader it depends on whose shares they are instead. */
export const isInTarget = (target: RuleTarget, def: AssetDefinition): boolean =>
  target.scope === 'trader' || covers(target, def)

/** Whether an active rule of this account looks after shares of an asset. */
export const isTradedBy = (
  rule: AutomationRule,
  accountId: AccountId,
  def: AssetDefinition,
): boolean =>
  rule.enabled &&
  rule.accountId === accountId &&
  // A house rule that only sells is no reason to keep shares for it.
  (rule.actionType === 'buy' || rule.target.scope === 'ticker') &&
  isInTarget(rule.target, def)

export function getRuleName({
  triggerType,
  actionType,
}: Pick<RuleSettings, 'triggerType' | 'actionType'>): string {
  return TRIGGERS[triggerType].names[actionType] ?? 'Rule'
}

/** Priority 1 runs first. Closes the gaps that a move or a deletion leaves. */
export function renumber(rules: readonly AutomationRule[]): AutomationRule[] {
  return rules.map((rule, index) => ({ ...rule, priority: index + 1 }))
}

export const isTriggerType = (value: unknown): value is RuleTriggerType =>
  typeof value === 'string' && Object.hasOwn(TRIGGERS, value)

/** Only the settings, without anything else the object carries. */
export function pickSettings(source: RuleSettings): RuleSettings {
  const { triggerType, target, threshold, regimeId, actionType, sizingMode, size, cooldownTicks } =
    source
  return { triggerType, target, threshold, regimeId, actionType, sizingMode, size, cooldownTicks }
}

/** A trader who left is no error. The rule then has nothing to do. */
const isValidTarget = (value: unknown, market: Market): value is RuleTarget => {
  if (isValidAssignment(value, market)) return true
  if (typeof value !== 'object' || value === null) return false
  const { scope, traderId } = value as Record<string, unknown>
  return scope === 'trader' && typeof traderId === 'string'
}

const isWithin = (value: unknown, { min, max }: { min: number; max: number }) =>
  typeof value === 'number' && value >= min && value <= max

/** Why the settings cannot work, or null. Also checks settings from a save. */
export function getSettingsError(settings: RuleSettings, market: Market): string | null {
  const { triggerType, actionType, sizingMode, target, regimeId } = settings
  if (!isTriggerType(triggerType)) return 'Unknown trigger.'
  const trigger = TRIGGERS[triggerType]
  if (!Object.hasOwn(trigger.names, actionType)) return 'This trigger cannot do that.'
  if (!trigger.sizingModes.includes(sizingMode)) return 'This trigger cannot use that size.'
  if (!isValidTarget(target, market)) return 'Unknown asset or sector.'
  if (target.scope === 'trader' && actionType === 'buy') return 'Traders decide themselves what to buy.'
  if (triggerType === 'regime' && !REGIMES_BY_ID.has(String(regimeId))) return 'Unknown market regime.'

  const { min, max } = trigger.threshold
  if (!isWithin(settings.threshold, trigger.threshold)) {
    return `The trigger must be between ${min} and ${max.toLocaleString('en-US')}.`
  }
  const { size } = SIZING_MODES[sizingMode]
  if (size && !isWithin(settings.size, size)) {
    return `The size must be between ${size.min} and ${size.max.toLocaleString('en-US')}.`
  }
  if (!isWithin(settings.cooldownTicks, { min: 0, max: MAX_RULE_COOLDOWN_TICKS })) {
    return 'The cooldown is out of range.'
  }
  return null
}
