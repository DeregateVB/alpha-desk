import { lasts } from './pace'

/**
 * What staff who run house rules know how to do. Each is one or two ready-made rules of `automation.ts`.
 * Append a play to teach them something new.
 */
export interface RulePlayDefinition {
  id: string
  /** Templates that are added together. The first is judged, the others go with it. */
  templates: readonly [string, ...string[]]
  /** Who can think of it: 1 anybody, 2 somebody good, 3 a master of the job. */
  tier: 1 | 2 | 3
  /** Numbers that they choose from for the first rule, in its own unit. Missing: only the one of the template. */
  numbers?: readonly number[]
  /** Only for the trader who loses money most often, not for the whole firm. */
  isForStruggler?: true
}

export const RULE_PLAYS: readonly RulePlayDefinition[] = [
  { id: 'take-gains', templates: ['take-profit'], tier: 1, numbers: [6, 12, 20] },
  { id: 'cut-losses', templates: ['stop-loss'], tier: 1, numbers: [6, 10, 15] },
  { id: 'trim-gains', templates: ['gains-taker'], tier: 2, numbers: [5, 8, 12] },
  { id: 'stale-losers', templates: ['stale-loser'], tier: 2, numbers: [120, 240, 480] },
  { id: 'hedge', templates: ['downturn-hedge', 'close-hedge'], tier: 2 },
  { id: 'leash', templates: ['stop-loss'], tier: 2, isForStruggler: true, numbers: [4, 8, 12] },
  { id: 'oil-shield', templates: ['input-shield', 'oil-exit'], tier: 3 },
]

export const RULE_PLAYS_BY_ID: ReadonlyMap<string, RulePlayDefinition> = new Map(RULE_PLAYS.map((play) => [play.id, play]))

/** What it takes to be of tier 2 and 3: skill at the job and level. */
export const STEWARD_TIERS = [
  { tier: 3, skill: 80, level: 60 },
  { tier: 2, skill: 45, level: 15 },
] as const

/** By tier: market days between two looks, days a rule is watched before it is judged, judged orders needed, rules at once, the part of
 * the orders of their rules that they look at before those go out, and the percent of free cash that one hedge may take. */
export const STEWARD_PACE: Readonly<Record<1 | 2 | 3, { every: number; watch: number; orders: number; most: number; sight: number; cash: number }>> = {
  1: { every: lasts('medium'), watch: lasts('long'), orders: 6, most: 1, sight: 0.1, cash: 5 },
  2: { every: lasts('short', 2), watch: lasts('medium', 2), orders: 5, most: 3, sight: 0.6, cash: 15 },
  3: { every: lasts('short'), watch: lasts('medium'), orders: 4, most: 5, sight: 1, cash: 30 },
}

/** What a mere hunch about the times counts next to the trades that a rule would touch now, as a share of what the account is worth. */
export const STEWARD_HUNCH = 0.01

/** Days that a dropped play stays off, as times the watching time. */
export const STEWARD_COOLING = 2
export const STEWARD_LOG_LENGTH = 12
