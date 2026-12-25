import type { GameState } from '../src/types/game'

/** Changes a game the way a player would. Runs once per market day. */
export type Player = (state: GameState) => GameState

/** Follows one number through one game. */
export interface Gauge {
  /** Called once per market day, for what the last state alone does not tell. */
  watch?: (state: GameState) => void
  /** Null if there is nothing to report, such as an office that was never reached. */
  read: (state: GameState) => number | null
}

/** Something to measure. Any scenario can list it. */
export interface Measure {
  id: string
  label: string
  format: (value: number) => string
  /** Gets the game as it starts, after the variant has set it up. */
  start: (state: GameState) => Gauge
}

/** One of the situations that a scenario compares. */
export interface Variant {
  id: string
  label: string
  create: (seed: number) => GameState
  player?: Player
  /** Bends the rules of the world. Runs after every tick, and also gets the state before it. */
  world?: (state: GameState, before: GameState) => GameState
  /** What is switched off in these games, as `feature:clients` or `perk:old-umbrella`. */
  off?: readonly string[]
}

/** One question about the balance of the game, and how to answer it. */
export interface Scenario {
  id: string
  question: string
  /** What a reader has to know to understand the table. */
  setup: string
  years: number
  /** Games per variant. More of them make the averages more certain. */
  games: number
  variants: readonly Variant[]
  measures: readonly Measure[]
  /** What good balance looks like. The report says where the game differs. */
  checks: readonly Check[]
}

/** `unclear` means that chance could explain it, and more games are needed. */
export type Verdict = 'ok' | 'problem' | 'unclear'

export interface Finding {
  verdict: Verdict
  text: string
  /** More games would not change it, so a test may stop. Missing: nobody knows. */
  isSure?: boolean
}

export type Check = (results: Results) => Finding

/** The values of one variant, one per game and in the same order for all variants. */
export type Results = (variantId: string, measureId: string) => readonly (number | null)[]

/** One game to play. Plain data, so that it can be sent to another thread. */
export interface Job {
  scenarioId: string
  variantId: string
  seed: number
  years: number
  /** What is switched off in this game, on top of what the variant asks for. */
  off?: readonly string[]
}

export interface JobResult {
  job: Job
  /** By measure id. */
  values: Record<string, number | null>
}
