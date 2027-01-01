import { RULE_PRESETS_BY_ID, RULE_TEMPLATES_BY_ID } from '../../data/automation'
import { MAX_AUTOMATION_RULES } from '../../data/config'
import type { AutomationRule, GameState, RuleSettings } from '../../types/game'
import { FIRM_ID } from '../accounts'
import { getSettingsError, renumber } from '../automationRule'
import { getCare, getEngineer } from '../engineering'
import { getMarket } from '../listings'
import { forgetResults } from '../ruleResults'
import { findPlay } from '../ruleSteward'
import { isFeatureOn } from '../switches'
import type { ActionResult } from './shared'
import { fail, OFF, ok } from './shared'

/** Rules of the house. */

/** Adds every rule of a set, switched off. */
export function addRulePreset(state: GameState, presetId: string): ActionResult {
  const preset = RULE_PRESETS_BY_ID.get(presetId)
  if (!preset) return fail('Unknown set of rules.')
  let next = state
  for (const templateId of preset.templates) {
    const added = addAutomationRule(next, templateId)
    // All of them or none.
    if (!added.ok) return added
    next = added.state
  }
  return ok(next)
}

/** Whether chiefs may pass a rule on to their teams. It says nothing about the main team, so a rule of staff stays theirs. */
export const setRuleMainOnly = (state: GameState, ruleId: string, isMainOnly: boolean): ActionResult =>
  changeRule(state, ruleId, ({ isMainOnly: _before, ...rule }) => (isMainOnly ? { ...rule, isMainOnly } : rule))

/** Adds a ready-made rule at the bottom of the stack, switched off. */
export function addAutomationRule(state: GameState, templateId: string): ActionResult {
  if (!isFeatureOn('automation')) return fail(OFF)
  const template = RULE_TEMPLATES_BY_ID.get(templateId)
  if (!template) return fail('Unknown rule template.')
  const { rules, log } = state.automation
  if (rules.length >= MAX_AUTOMATION_RULES) {
    return fail(`You can have up to ${MAX_AUTOMATION_RULES} rules. Delete one first.`)
  }
  // Past every id in use, and past those of deleted rules still in the log.
  const numbers = [...rules.map((r) => r.id), ...log.map((entry) => entry.ruleId)]
    .map((id) => Number(id.replace('rule-', '')))
    .filter(Number.isInteger)
  const rule: AutomationRule = {
    ...template.settings,
    id: `rule-${Math.max(0, ...numbers) + 1}`,
    accountId: FIRM_ID,
    enabled: false,
    priority: rules.length + 1,
    lastTriggeredTick: null,
    lastRegimeTick: null,
    runs: 0,
  }
  return setRules(state, [...rules, rule])
}

export function toggleAutomationRule(state: GameState, ruleId: string): ActionResult {
  return changeRule(state, ruleId, (rule) => ({ ...keep(rule), enabled: !rule.enabled }))
}

/** Whether a systems engineer may try out other numbers. If not, the rule gets back the number of the player. */
export function setRuleFixed(state: GameState, ruleId: string, isFixed: boolean): ActionResult {
  const base = getCare(state, ruleId)?.base
  return changeRule(state, ruleId, ({ isFixed: _before, ...rule }) =>
    isFixed ? { ...keep(rule), ...(base !== undefined && { threshold: base }), isFixed: true } : rule,
  )
}

/** Swaps a rule with the one above or below it. */
export function reorderAutomationRule(
  state: GameState,
  ruleId: string,
  direction: 'up' | 'down',
): ActionResult {
  const rules = [...state.automation.rules]
  const from = rules.findIndex((rule) => rule.id === ruleId)
  const to = direction === 'up' ? from - 1 : from + 1
  const [moved, other] = [rules[from], rules[to]]
  if (!moved) return fail('Unknown rule.')
  if (!other) return fail(`This rule is already at the ${direction === 'up' ? 'top' : 'bottom'}.`)
  rules[from] = other
  rules[to] = moved
  return setRules(state, rules)
}

export function updateAutomationRuleThreshold(
  state: GameState,
  ruleId: string,
  threshold: number,
  byStaff = false,
): ActionResult {
  return updateAutomationRule(state, ruleId, { threshold }, byStaff)
}

/** Changes any settings except the trigger, which decides what the others mean. */
export function updateAutomationRule(
  state: GameState,
  ruleId: string,
  changes: Partial<Omit<RuleSettings, 'triggerType'>>,
  /** A change by staff leaves the rule theirs. One by the player makes it the player's. */
  byStaff = false,
): ActionResult {
  const rule = state.automation.rules.find((r) => r.id === ruleId)
  if (!rule) return fail('Unknown rule.')
  const changed = { ...rule, ...changes }
  const error = getSettingsError(changed, getMarket(state))
  return error ? fail(error) : changeRule(state, ruleId, () => (byStaff ? changed : keep(changed)))
}

/** A play of staff can be two rules. They come together, so they go together. */
export function deleteAutomationRule(state: GameState, ruleId: string): ActionResult {
  const { rules, steward } = state.automation
  const gone = rules.find((rule) => rule.id === ruleId)
  if (!gone) return fail('Unknown rule.')
  const play = gone.staffId === undefined ? undefined : gone.play
  const goes = (rule: AutomationRule) => rule === gone || (play !== undefined && rule.staffId !== undefined && rule.play === play)
  const next = rules.filter(goes).reduce((before, { id }) => forgetResults(before, id), state)
  // Thrown out by the player, so staff do not bring it back.
  const vetoed = play === undefined || steward.vetoed.includes(play) ? steward.vetoed : [...steward.vetoed, play]
  return setRules({ ...next, automation: { ...next.automation, steward: { ...steward, vetoed } } }, rules.filter((rule) => !goes(rule)))
}

/** The player's own from now on. One that staff had added is locked with it, so that nobody tunes its number either. */
const keep = ({ staffId, play: _play, sinceTick: _since, ...rule }: AutomationRule): AutomationRule =>
  staffId === undefined ? rule : { ...rule, isFixed: true }

export const keepRule = (state: GameState, ruleId: string): ActionResult => changeRule(state, ruleId, keep)

/** Lets staff run a rule of the player. Only rules that they know how to judge. */
export function handOverRule(state: GameState, ruleId: string): ActionResult {
  const engineer = getEngineer(state)
  if (!engineer) return fail('Nobody here can run rules. Hire a systems engineer.')
  const rule = state.automation.rules.find(({ id }) => id === ruleId)
  const play = rule && findPlay(rule)
  if (!rule || !play || rule.accountId !== FIRM_ID) return fail('Staff do not know how to run this rule.')
  const { isFixed: _fixed, ...open } = rule
  const { steward } = state.automation
  const allowed = { ...state, automation: { ...state.automation, steward: { ...steward, vetoed: steward.vetoed.filter((id) => id !== play) } } }
  return changeRule(allowed, ruleId, () => ({ ...open, staffId: engineer.id, play, sinceTick: state.tick }))
}

export function setRuleStewardOn(state: GameState, on: boolean): ActionResult {
  const { steward } = state.automation
  return ok({ ...state, automation: { ...state.automation, steward: { ...steward, on } } })
}

/** Staff may try the plays again that the player threw out. */
export function allowAllPlays(state: GameState): ActionResult {
  const { steward } = state.automation
  return ok({ ...state, automation: { ...state.automation, steward: { ...steward, vetoed: [] } } })
}

function changeRule(
  state: GameState,
  ruleId: string,
  change: (rule: AutomationRule) => AutomationRule,
): ActionResult {
  const { rules } = state.automation
  if (!rules.some((rule) => rule.id === ruleId)) return fail('Unknown rule.')
  return setRules(state, rules.map((rule) => (rule.id === ruleId ? change(rule) : rule)))
}

const setRules = (state: GameState, rules: readonly AutomationRule[]): ActionResult =>
  ok({ ...state, automation: { ...state.automation, rules: renumber(rules) } })
