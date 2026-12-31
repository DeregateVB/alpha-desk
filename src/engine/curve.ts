import type { SkillCurve } from '../data/skillCurves'

/**
 * Reads a curve between its points. Skill outside the curve uses its ends. It is asked so often
 * that it takes the points apart by index: unpacking them with `[a, b] =` showed up in a profile.
 */
export function readCurve(curve: SkillCurve, skill: number): number {
  const first = curve[0]
  let fromSkill = first ? first[0] : 0
  let fromValue = first ? first[1] : 0
  if (skill <= fromSkill) return fromValue
  for (let i = 1; i < curve.length; i++) {
    const point = curve[i]!
    const toSkill = point[0]
    const toValue = point[1]
    if (skill <= toSkill && toSkill > fromSkill) {
      return fromValue + (toValue - fromValue) * ((skill - fromSkill) / (toSkill - fromSkill))
    }
    fromSkill = toSkill
    fromValue = toValue
  }
  return fromValue
}
