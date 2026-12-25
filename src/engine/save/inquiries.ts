import { MAX_SKILL, MIN_SKILL, VERDICT_REPORTS } from '../../data/config'
import type { BossGuess, InquiriesState, Inquiry, InquiryReason, Verdict } from '../../types/game'
import { isRecord, toNumber, toRecord } from './raw'

/** What analysts know about bosses. Whoever or whatever is gone is dropped by the stage on the next day. */

const REASONS: readonly unknown[] = ['newCeo', 'newTeam', 'followed', 'unknown'] satisfies InquiryReason[]

const toMoves = (raw: unknown): number[] =>
  (Array.isArray(raw) ? raw : []).slice(0, VERDICT_REPORTS).map((move) => toNumber(move, 0))

function hydrateVerdict(raw: unknown, tick: number): Verdict[] {
  const { assetId, analystId, guesses, moves, ...rest } = toRecord(raw)
  if (typeof assetId !== 'string' || typeof analystId !== 'string') return []
  return [
    {
      assetId,
      analystId,
      tick: Math.min(tick, toNumber(rest.tick, tick, 0)),
      guesses: Object.fromEntries(
        Object.entries(toRecord(guesses)).flatMap(([postId, guess]): [string, BossGuess][] => {
          const { bossId, skill } = toRecord(guess)
          return typeof bossId === 'string' ? [[postId, { bossId, skill: Math.min(MAX_SKILL, toNumber(skill, MIN_SKILL, MIN_SKILL)) }]] : []
        }),
      ),
      sure: Math.min(1, toNumber(rest.sure, 0, 0)),
      moves: { told: toMoves(toRecord(moves).told), truth: toMoves(toRecord(moves).truth) },
      movesTick: Math.min(tick, toNumber(rest.movesTick, 0, 0)),
    },
  ]
}

export function hydrateInquiries(raw: unknown, tick: number, fresh: InquiriesState): InquiriesState {
  const saved = toRecord(raw)
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    work: Object.fromEntries(
      Object.entries(toRecord(saved.work)).flatMap(([id, entry]): [string, Inquiry][] => {
        if (!isRecord(entry) || typeof entry.assetId !== 'string') return []
        const reason = REASONS.includes(entry.reason) ? (entry.reason as InquiryReason) : 'unknown'
        return [[id, { assetId: entry.assetId, reason, done: Math.min(1, toNumber(entry.done, 0, 0)) }]]
      }),
    ),
    verdicts: (Array.isArray(saved.verdicts) ? saved.verdicts : []).flatMap((entry) => hydrateVerdict(entry, tick)),
  }
}
