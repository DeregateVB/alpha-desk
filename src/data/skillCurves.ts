/**
 * What a skill level means for a decision, as points of a line from skill 1 to
 * 99. Every step has to be felt, so early levels change the most.
 */
export type SkillCurve = readonly [skill: number, value: number][]

/** How far off a guess usually is, as a share of the real value. */
export const JUDGMENT_ERROR: SkillCurve = [
  [1, 0.6],
  [10, 0.45],
  [20, 0.35],
  [30, 0.25],
  [50, 0.15],
  [70, 0.08],
  [99, 0.03],
]

/** Chance to notice each option at all. */
export const NOTICE_CHANCE: SkillCurve = [
  [1, 0.15],
  [10, 0.25],
  [20, 0.35],
  [30, 0.45],
  [50, 0.65],
  [70, 0.8],
  [99, 0.98],
]

/**
 * How far someone falls for a temptation, such as a stock that everyone talks
 * about. 1 = takes it at face value.
 */
export const TEMPTATION: SkillCurve = [
  [1, 1],
  [10, 0.7],
  [20, 0.45],
  [30, 0.3],
  [50, 0.12],
  [70, 0.04],
  [99, 0],
]

/**
 * Most of their budget that a trader puts into one asset, by risk control. Less
 * means steadier results.
 */
export const POSITION_SHARE: SkillCurve = [
  [1, 0.5],
  [20, 0.35],
  [50, 0.2],
  [99, 0.15],
]
