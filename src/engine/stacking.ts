import { MAX_CHANCE } from '../data/config'

/**
 * How bonuses of one kind stack. Every pipeline of bonuses uses this file, so a
 * change here changes the whole game.
 *
 * The data says what each bonus does alone, as a factor: 1.1 is 10% more, 0.8 is
 * 20% less. Factors are turned into points that add up:
 *
 * - 1.1 is +0.1, so ten of them double something.
 * - 0.8 divides by 1.25 and is -0.25. So costs get smaller and smaller, but never
 *   reach zero.
 *
 * A bonus that should multiply after all, such as a key step of a skill tree,
 * would be a second list of factors here, applied to the sum.
 */
const toPoints = (factor: number): number => (factor >= 1 ? factor - 1 : 1 - 1 / factor)
const toFactor = (points: number): number => (points >= 0 ? 1 + points : 1 / (1 - points))

const isFactor = (value: number): boolean => Number.isFinite(value) && value > 0

export const stackMults = (factors: readonly number[]): number =>
  toFactor(factors.reduce((sum, factor) => sum + (isFactor(factor) ? toPoints(factor) : 0), 0))

/** Everything in `parts` together. Keys in `offsets` are plain sums, and all others factors. */
export function stackModifiers<T extends { [K in keyof T]: number }>(
  base: Readonly<T>,
  parts: readonly Partial<T>[],
  offsets?: ReadonlySet<keyof T>,
): T {
  const result: T = { ...base }
  if (parts.length === 0) return result
  // Runs for every person in every tick, so it goes without lists in between.
  for (const key of Object.keys(base) as (keyof T)[]) {
    const isOffset = offsets?.has(key) ?? false
    let sum = isOffset ? (base[key] as number) : 0
    for (const part of parts) {
      const value: number | undefined = part[key]
      if (value === undefined || !Number.isFinite(value)) continue
      if (isOffset) sum += value
      else if (isFactor(value)) sum += toPoints(value)
    }
    result[key] = (isOffset ? sum : base[key] * toFactor(sum)) as T[keyof T]
  }
  return result
}

/** For a chance or a share that bonuses can raise. Nothing is ever certain. */
export const capChance = (chance: number): number => Math.min(MAX_CHANCE, chance)
