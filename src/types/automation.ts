import type { AccountId } from './account'
import type { AssetId } from './market'
import type { StaffAssignment } from './staff'

/** Rules of the house. */

export type RuleTriggerType = 'dip' | 'profit' | 'loss' | 'regime' | 'dividends' | 'coverage' | 'spike' | 'stale'

export type RuleActionType = 'buy' | 'sell'

/** `percent` is of cash when buying, and of the position when selling. */
export type RuleSizingMode = 'percent' | 'amount' | 'shares' | 'dividends'

/** A trader stands for what they look after, whatever it is. */
export type RuleTarget = StaffAssignment | { scope: 'trader'; traderId: string }

/** What the player decides about a rule. */
export interface RuleSettings {
  triggerType: RuleTriggerType
  /** What the rule watches and trades. */
  target: RuleTarget
  /** In the unit of the trigger: whole percents, dollars or market days. */
  threshold: number
  /** Regime rules only: the regime to act on. */
  regimeId: string | null
  actionType: RuleActionType
  sizingMode: RuleSizingMode
  /** In the unit of the sizing mode. `dividends` ignores it. */
  size: number
  cooldownTicks: number
}

export interface AutomationRule extends RuleSettings {
  id: string
  /** Whose cash and shares the rule trades with. */
  accountId: AccountId
  enabled: boolean
  /** Nobody but the player changes its number. */
  isFixed?: true
  /** Chiefs of extra teams may not pass it on to their people. */
  isMainOnly?: true
  /** The person who added it and may change or drop it. Missing: the player's own, which nobody else touches. */
  staffId?: string
  /** Which play of `data/rulePlays.ts` it is, for a rule of staff. */
  play?: string
  /** Since when staff have watched it. */
  sinceTick?: number
  /** 1 runs first. Always the position in the list, plus 1. */
  priority: number
  lastTriggeredTick: number | null
  /** Start of the regime that a regime rule last acted on. */
  lastRegimeTick: number | null
  /** Orders placed so far. */
  runs: number
}

/** One order placed by a rule. Stays readable after the rule is deleted. */
export interface AutomationLogEntry {
  /** Whose trade a rule closed. Missing for shares that nobody looked after. */
  traderName?: string
  tick: number
  ruleId: string
  triggerType: RuleTriggerType
  actionType: RuleActionType
  assetId: AssetId
  shares: number
  /** Cash paid or received, costs included. */
  total: number
  /** Fee and slippage. */
  costs: number
  /** Placed ahead of a regime shift. */
  early: boolean
  /** Dollars that the order brought or cost. Missing until it is judged. */
  result?: number
}

/** How one rule did with one set of settings. Going back to old settings goes on with the same try. */
export interface RuleTry {
  id: number
  ruleId: string
  settings: RuleSettings
  /** Judged orders, and how many of them helped. */
  orders: number
  good: number
  /** Ticks that the rule was on with these settings. */
  ticks: number
  /** What each order brought as a share of what the account was worth, summed up. */
  effect: number
  /** The same squared, to tell luck from skill. */
  squares: number
  lastTick: number
}

/** An order whose effect is not known yet. */
export interface OpenRuleOrder {
  tryId: number
  tick: number
  assetId: AssetId
  actionType: RuleActionType
  shares: number
  /** Cash paid or received, costs included. */
  total: number
  traderName?: string
}

/** Belongs to `ruleResults.ts`. */
export interface RuleResults {
  tries: RuleTry[]
  open: OpenRuleOrder[]
}

export interface RuleStewardEntry {
  tick: number
  text: string
}

/** Staff who run rules of the house. Belongs to `ruleStewardStage.ts`. */
export interface RuleStewardState {
  rngState: number
  /** The player's switch. */
  on: boolean
  /** Next market day on which somebody looks at the rules. */
  nextTick: number
  /** Plays that the player threw out. Staff leave them alone until allowed again. */
  vetoed: string[]
  /** Plays that did not work, and until when they stay off. */
  cooling: Record<string, number>
  /** Newest first. */
  log: RuleStewardEntry[]
}

/** What a chief made of one rule of the house for their own team. */
export interface TeamRule {
  on: boolean
  /** The words of the chief. */
  why: string
  lastTriggeredTick: number | null
  runs: number
}

export interface TeamRules {
  /** When the chief looks at the rules again. */
  nextTick: number
  /** By the id of the rule. */
  rules: Record<string, TeamRule>
}

export interface AutomationState {
  rules: AutomationRule[]
  /** Newest first, up to `AUTOMATION_LOG_LENGTH`. */
  log: AutomationLogEntry[]
  /** Counts up to the next check of all rules. */
  checkProgress: number
  results: RuleResults
  steward: RuleStewardState
  /** Extra teams by account. Belongs to `teamRules.ts`. */
  teams: Record<AccountId, TeamRules>
}
