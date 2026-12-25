/** Paths of all numbers that are none. */
export function findBrokenNumbers(value: unknown, path = ''): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [path]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, entry]) => findBrokenNumbers(entry, `${path}.${key}`))
}
