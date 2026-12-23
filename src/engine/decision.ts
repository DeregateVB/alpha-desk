import { JUDGMENT_ERROR, NOTICE_CHANCE, TEMPTATION, type SkillCurve } from '../data/skillCurves'
import { nextGaussian, nextUniform } from './rng'

/**
 * How everyone in the game makes a choice. A stage lists the options with their
 * real worth, `decide` picks what the person believes is best, and the stage
 * then carries it out with a normal action. Skill never changes the options. It
 * decides how many of them a person sees, and how well they judge them.
 */

export interface Option<T> {
  choice: T
  /** What it is really worth, compared with doing nothing. */
  value: number
  /** How large the amounts involved are. A guess is off by a share of this. */
  scale: number
  /** What it wrongly seems to be worth on top. Skill sees through it. */
  temptation?: number
  /** Overrides the person's own skill, for example when research helps here. */
  skill?: number
}

export interface Decision<T> {
  rngState: number
  /** Null when doing nothing looks best. */
  picked: {
    choice: T
    /** What the person believed, for their diary. Compare it with the result. */
    estimate: number
  } | null
}

/** Reads a curve between its points. Skill outside the curve uses its ends. */
export function readCurve(curve: SkillCurve, skill: number): number {
  let [fromSkill, fromValue] = curve[0] ?? [0, 0]
  if (skill <= fromSkill) return fromValue
  for (const [toSkill, toValue] of curve) {
    if (skill <= toSkill && toSkill > fromSkill) {
      const share = (skill - fromSkill) / (toSkill - fromSkill)
      return fromValue + (toValue - fromValue) * share
    }
    fromSkill = toSkill
    fromValue = toValue
  }
  return fromValue
}

/** What a person believes `value` is, such as an analyst guessing a fair price. */
export function judge(
  rngState: number,
  value: number,
  scale: number,
  skill: number,
): { rngState: number; estimate: number } {
  const noise = nextGaussian(rngState)
  return {
    rngState: noise.rngState,
    estimate: value + scale * readCurve(JUDGMENT_ERROR, skill) * noise.value,
  }
}

export function decide<T>(
  rngState: number,
  options: readonly Option<T>[],
  skill: number,
): Decision<T> {
  let picked: Decision<T>['picked'] = null
  for (const { choice, value, scale, temptation = 0, skill: ownSkill = skill } of options) {
    const luck = nextUniform(rngState)
    rngState = luck.rngState
    if (luck.value >= readCurve(NOTICE_CHANCE, ownSkill)) continue
    const seeming = value + temptation * readCurve(TEMPTATION, ownSkill)
    const guess = judge(rngState, seeming, scale, ownSkill)
    rngState = guess.rngState
    if (guess.estimate > (picked?.estimate ?? 0)) picked = { choice, estimate: guess.estimate }
  }
  return { rngState, picked }
}
