import type { SkillCurve } from '../data/skillCurves'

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
