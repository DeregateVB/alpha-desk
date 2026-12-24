import { formatPercent } from '../components/format'
import type { SkillCurve } from '../data/skillCurves'
import { readCurve } from '../engine/decision'

/** Small helpers for texts with numbers in them. */

/** A share without needless digits: "20%" or "0.05%". */
export const percent = (share: number): string => `${Number((share * 100).toFixed(2))}%`

/** What a curve means for a beginner, a professional and the best: "85% at skill 1, ...". */
export const atSkills = (
  curve: SkillCurve,
  format: (value: number) => string = (value) => formatPercent(value, 0),
): string =>
  [1, 50, 99].map((skill) => `${format(readCurve(curve, skill))} at skill ${skill}`).join(', ')

/** What a curve by level is at some levels, in times of the usual. */
export const atLevels = (curve: SkillCurve): string =>
  [5, 10, 20, 50].map((level) => `${readCurve(curve, level)} times at level ${level}`).join(', ')
