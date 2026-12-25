/** Seeded random numbers. The seed lives in GameState, so ticks are repeatable. */

export interface RngResult {
  value: number
  rngState: number
}

/** Mulberry32: uniform in [0, 1). */
export function nextUniform(rngState: number): RngResult {
  const next = (rngState + 0x6d2b79f5) >>> 0
  let t = next
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, rngState: next }
}

/** Standard normal, by Box-Muller. */
export function nextGaussian(rngState: number): RngResult {
  const a = nextUniform(rngState)
  const b = nextUniform(a.rngState)
  const radius = Math.sqrt(-2 * Math.log(1 - a.value))
  return { value: radius * Math.cos(2 * Math.PI * b.value), rngState: b.rngState }
}

/**
 * A second stream for work that needs more numbers in one game than in another, such
 * as one per company. The main stream moves on by one, so everything else keeps its luck.
 */
export function forkRng(rngState: number): { own: number; rngState: number } {
  const next = nextUniform(rngState)
  return { own: Math.floor(next.value * 4294967296) >>> 0, rngState: next.rngState }
}

/** FNV-1a: the same number for the same text, always. `before` is the hash of what comes in front of the text. */
export function hashText(text: string, before = 0x811c9dc5): number {
  let hash = before
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    hash = Math.imul(hash ^ code, 0x01000193)
    // A sign of two parts, such as an emoji, counts with its first. Old games depend on it.
    if ((code & 0xfc00) === 0xd800 && (text.charCodeAt(i + 1) & 0xfc00) === 0xdc00) i++
  }
  return hash >>> 0
}

/** Rolls that follow from a text alone, so they are the same whenever somebody asks. */
export function createRolls(text: string): () => number {
  let rngState = hashText(text)
  return () => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
}
