/** Reads values that may be anything. Nothing here knows the game. */

export type RawRecord = Record<string, unknown>

export const isRecord = (value: unknown): value is RawRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export const toRecord = (value: unknown): RawRecord => (isRecord(value) ? value : {})

export const toNumber = (value: unknown, fallback: number, min = -Infinity): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback

export const toShare = (value: unknown, fallback: number) => Math.min(1, toNumber(value, fallback, 0))

/** Every field of `T` has to be named, and an optional one may be undefined. */
type Complete<T> = { [K in Exclude<keyof T, never>]: T[K] }

/**
 * Builds everything that has optional fields or defaults. A field that was added to the
 * type but not here is a type error, or loading a game would lose it without a word.
 * Fields that are undefined are left out, as in a save.
 */
export function complete<T extends object>(fields: Complete<T>): T {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined)
  return Object.fromEntries(entries) as T
}
