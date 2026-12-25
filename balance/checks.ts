import { isNumber, mean, standardError } from './statistics'
import type { Check, Finding, Measure, Variant, Verdict } from './types'

/** Ready-made checks. A scenario can also bring its own function. */

/** How many standard errors a result must be away from a limit to count. */
const CERTAINTY = 2

/** Looking again after every few games finds something by chance more often, so stopping early needs more. */
const SURE = 2.6

/** What a few games need for the same certainty as many (Cornish-Fisher). */
const forFew = (z: number, count: number): number => {
  const freedom = count - 1
  return freedom < 1 ? Infinity : z + (z ** 3 + z) / (4 * freedom) + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * freedom ** 2)
}

/** The verdict, and whether more games could still change it. */
const judge = (values: readonly number[], min: number, max: number): Pick<Finding, 'verdict' | 'isSure'> => ({
  verdict: getVerdict(values, min, max, CERTAINTY),
  isSure: getVerdict(values, min, max, forFew(SURE, values.length)) !== 'unclear',
})

function getVerdict(values: readonly number[], min: number, max: number, certainty: number): Verdict {
  if (values.length === 0) return 'unclear'
  const average = mean(values)
  const margin = certainty * standardError(values)
  if (average - margin >= min && average + margin <= max) return 'ok'
  return average + margin < min || average - margin > max ? 'problem' : 'unclear'
}

const describe = (values: readonly number[], measure: Measure): string =>
  values.length === 0 ? 'no result' : measure.format(mean(values))

/** `better` must beat `worse` by at least `gap`, in the unit of the measure. */
export const beats =
  (better: Variant, worse: Variant, measure: Measure, gap: number, claim: string): Check =>
  (results): Finding => {
    const other = results(worse.id, measure.id)
    // Game by game, because both variants of one game start from the same seed.
    const gaps = results(better.id, measure.id).flatMap((value, i) => {
      const against = other[i]
      return isNumber(value) && isNumber(against) ? [value - against] : []
    })
    return {
      ...judge(gaps, gap, Infinity),
      text: `${claim}: ahead by ${describe(gaps, measure)}, should be at least ${measure.format(gap)}.`,
    }
  }

/** The average of a measure must lie between two limits. */
export const staysWithin =
  (variant: Variant, measure: Measure, min: number, max: number, claim: string): Check =>
  (results): Finding => {
    const values = results(variant.id, measure.id).filter(isNumber)
    const limits = [
      Number.isFinite(min) ? `at least ${measure.format(min)}` : '',
      Number.isFinite(max) ? `at most ${measure.format(max)}` : '',
    ].filter(Boolean)
    return {
      ...judge(values, min, max),
      text: `${claim}: ${describe(values, measure)}, should be ${limits.join(' and ')}.`,
    }
  }

/** In the same games, one measure must be above another one. */
export const isHigher =
  (variant: Variant, measure: Measure, than: Measure, claim: string): Check =>
  (results): Finding => {
    const other = results(variant.id, than.id)
    const gaps = results(variant.id, measure.id).flatMap((value, i) => {
      const against = other[i]
      return isNumber(value) && isNumber(against) ? [value - against] : []
    })
    return { ...judge(gaps, 0, Infinity), text: `${claim}: ahead by ${describe(gaps, measure)}.` }
  }

/** A goal must be reached in at least this share of the games. */
export const isReached =
  (variant: Variant, measure: Measure, minShare: number, claim: string): Check =>
  (results): Finding => {
    const reached = results(variant.id, measure.id).map((value) => (isNumber(value) ? 1 : 0))
    return {
      verdict: reached.length > 0 && mean(reached) >= minShare ? 'ok' : 'problem',
      text: `${claim}: in ${reached.filter(Boolean).length} of ${reached.length} games.`,
    }
  }
