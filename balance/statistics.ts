/** Averages, and how far chance may have moved them. */

export const isNumber = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value)

export const mean = (values: readonly number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length

/** Standard error of the average. Unknown, so endless, for a single value. */
export function standardError(values: readonly number[]): number {
  if (values.length < 2) return Infinity
  const average = mean(values)
  const squares = values.reduce((sum, value) => sum + (value - average) ** 2, 0)
  return Math.sqrt(squares / (values.length - 1) / values.length)
}
