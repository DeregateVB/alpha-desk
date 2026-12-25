import type { AssetId } from './market'

/** Belongs to `engineering.ts`. */

/** What a systems engineer knows about one rule of the house. */
export interface RuleCare {
  /** How well the program knows the rule. 0 to 1: how likely it looks at an order before it goes out. */
  care: number
  /** The number that the player gave. The engineer never goes far away from it. */
  base: number
  /** The best number found so far, for a market with usual swings. */
  number: number
  /** What the engineer has set last. Something else means that the player changed it. */
  set: number
}

/** Another number of a rule, tried out for real. */
export interface RuleTest {
  ruleId: string
  staffId: string
  from: number
  to: number
  /** The mood of the market when it began. */
  moodId: string
  endsTick: number
}

/** An order that the program does not let out for now. */
export interface HeldOrder {
  ruleId: string
  assetId: AssetId
  /** Null for shares that nobody looks after. */
  traderId: string | null
  untilTick: number
}

export interface EngineeringState {
  rngState: number
  /** By id of the rule. */
  rules: Record<string, RuleCare>
  /** By id of the trader: how much of their work the program for them knows. 0 to 1. */
  programs: Record<string, number>
  /** The mood of the market that the programs were written for. */
  moodId: string | null
  tests: RuleTest[]
  held: HeldOrder[]
  /** No new test before that. */
  nextTestTick: number
  /** The machines stand still until then. */
  outageUntilTick: number
  /** Everything since the start of the game. */
  tested: number
  kept: number
  outages: number
}
