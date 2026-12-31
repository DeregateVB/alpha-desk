import type { PersonModifiers } from '../types/game'

/**
 * What lies past 99: ranks for skills, unlocks for levels, and the credit cycle. All numbers are here.
 * `engine/mastery.ts` and `engine/credit.ts` read them.
 */

/** A skill over `MAX_SKILL` counts in full work as `99 + soft * over / (over + knee)`: more, always less per point, never past `99 + soft`. */
export const STAT_OVERFLOW = { soft: 40, knee: 120 } as const
/** Every so many points past 99 are one rank of mastery. */
export const MASTERY_STEP = 20
/** Where the third tier of a skill begins. */
export const APEX_STAT = 200
/** How far the born limit of a skill rises with each level past 99. */
export const MASTERY_ROOM_PER_LEVEL = 1
/** Skill from each level past 99, for the strength of the job and for the others. */
export const MASTERY_GAIN = { primary: 1.1, other: 0.6 } as const
/** What each rank adds to a bonus. Below 0 takes away from a cost. */
export const MASTERY_PER_RANK: Readonly<Partial<Record<keyof PersonModifiers, number>>> = {
  studyMult: 0.02,
  breadthMult: 0.02,
  channelMult: 0.015,
  slipMult: -0.015,
  newsMult: 0.015,
  insightMult: 0.02,
  coachingMult: 0.02,
  momentMult: 0.01,
}
/** What a master teacher adds to what a student's XP is multiplied by, for each rank. */
export const MASTERY_TEACHING = 0.04

/** What a skill of `APEX_STAT` or more adds, by type of trader first and by job second. */
export const ROLE_MASTERY_AXIS: Readonly<Record<string, { name: string; modifiers: Partial<PersonModifiers> }>> = {
  'options-trader': { name: 'An eye for swings', modifiers: { studyMult: 1.15 } },
  'dividend-trader': { name: 'Steady hand with payers', modifiers: { temptationMult: 0.85 } },
  'quant-trader': { name: 'Many legs at once', modifiers: { channelMult: 1.15 } },
  analyst: { name: 'Early clues', modifiers: { newsMult: 1.15, scoutMult: 1.1 } },
}

export type UnlockKind = 'watchSlots' | 'abroadStocks' | 'thoughts'

/** What a level past 99 opens. Append or delete at any time: nothing of it is saved. */
export const LEVEL_BAND_UNLOCKS: readonly { level: number; kind: UnlockKind; amount: number; text: string; roles: readonly string[] }[] = [
  { level: 110, kind: 'watchSlots', amount: 1, text: '+1 stock on the watch list', roles: ['trader'] },
  { level: 125, kind: 'abroadStocks', amount: 2, text: '+2 stocks outside their field', roles: ['trader'] },
  { level: 150, kind: 'watchSlots', amount: 1, text: '+1 stock on the watch list', roles: ['trader'] },
  { level: 175, kind: 'watchSlots', amount: 1, text: '+1 stock on the watch list', roles: ['trader'] },
  { level: 200, kind: 'thoughts', amount: 1, text: 'can think about one more trade at once', roles: ['trader'] },
  { level: 250, kind: 'watchSlots', amount: 2, text: '+2 stocks on the watch list', roles: ['trader'] },
  { level: 300, kind: 'abroadStocks', amount: 4, text: '+4 stocks outside their field', roles: ['trader'] },
]

/** How far levels go, by the reputation of the firm. Nobody loses anything: experience waits. */
export const LEVEL_GATES: readonly { reputation: number; levelCap: number }[] = [
  { reputation: 0, levelCap: 199 },
  { reputation: 40, levelCap: 299 },
  { reputation: 90, levelCap: 300 },
]

export type CreditRegimeId = 'easing' | 'neutral' | 'tight' | 'credit_stress'

export const CREDIT_REGIMES: Readonly<Record<CreditRegimeId, { name: string; dividendDoubt: number; optionsDoubt: number; borrowBps: number }>> = {
  easing: { name: 'Money is cheap', dividendDoubt: -0.004, optionsDoubt: 0, borrowBps: 0 },
  neutral: { name: 'Money is normal', dividendDoubt: 0, optionsDoubt: 0, borrowBps: 0 },
  tight: { name: 'Money is tight', dividendDoubt: 0.006, optionsDoubt: 0.004, borrowBps: 40 },
  credit_stress: { name: 'Credit stress', dividendDoubt: 0.012, optionsDoubt: 0.008, borrowBps: 120 },
}

/** Which credit regime goes with which part of the market cycle: up to `until` of the way through it. */
export const CREDIT_CYCLE: Readonly<Record<string, readonly { until: number; regime: CreditRegimeId }[]>> = {
  expansion: [{ until: 0.4, regime: 'easing' }, { until: 0.75, regime: 'neutral' }, { until: 1, regime: 'tight' }],
  downturn: [{ until: 0.6, regime: 'credit_stress' }, { until: 1, regime: 'neutral' }],
}

/** Cost to borrow a share, in hundredths of a percent a year: the base, and what the most crowded stock adds. */
export const BORROW_BPS = { base: 25, crowded: 475 } as const
/** How much of a stock that firms hold is enough to worry a master, lower by rank. */
export const EARLY_CROWD = { perRank: 0.004, atLeast: 0.04 } as const
