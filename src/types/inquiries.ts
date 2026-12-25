import type { AssetId } from './market'
import type { BossPostId } from './bosses'

/** What analysts find out about the people who run listed companies. */

/** Why an analyst looks into a company. The words are in `src/engine/inquiryView.ts`. */
export type InquiryReason = 'newCeo' | 'newTeam' | 'followed' | 'unknown'

/** What an analyst works on now. */
export interface Inquiry {
  assetId: AssetId
  reason: InquiryReason
  /** From 0 to 1. */
  done: number
}

/** What an analyst thinks of one person. It counts only while that person has the job. */
export interface BossGuess {
  bossId: string
  /** Up to 99. It can be wrong. */
  skill: number
}

export interface Verdict {
  assetId: AssetId
  analystId: string
  /** The analyst looks into it only once, and again when somebody new runs it. */
  tick: number
  guesses: Record<BossPostId, BossGuess>
  /** From 0 to 1: how much the analyst believes in it. */
  sure: number
  /** What it does to the price, by each report after the next one: what the analyst says, and what is true. Nobody sees the truth. */
  moves: { told: number[]; truth: number[] }
  /** When `moves` were worked out. */
  movesTick: number
}

export interface InquiriesState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** By analyst. */
  work: Record<string, Inquiry>
  /** One for each analyst and company, the newest first. */
  verdicts: Verdict[]
}
