import type { Job, JobResult } from './types'

/**
 * For long runs in small pieces: the games of a scenario are cut into chunks by seed, and what is
 * played is written down after each one. `run.js` writes the files. Only for `--checkpoint`.
 */

export interface Checkpoint {
  /** Hash of the code that played. Another version of the game starts again. */
  version: string
  results: JobResult[]
}

/** Jobs are told apart by everything in them, as in the cache of played games. */
const getKey = (job: Job): string => JSON.stringify(job)

export function readCheckpoint(text: string | null, version: string): JobResult[] {
  if (!text) return []
  const saved = JSON.parse(text) as Checkpoint
  return saved.version === version ? saved.results : []
}

/** What is still to play, in chunks of so many seeds. Every variant of a seed is in the same chunk. */
export function planChunks(jobs: readonly Job[], done: readonly JobResult[], seedsAtOnce: number): Job[][] {
  const played = new Set(done.map(({ job }) => getKey(job)))
  const open = jobs.filter((job) => !played.has(getKey(job)))
  const seeds = [...new Set(open.map(({ seed }) => seed))].sort((a, b) => a - b)
  return Array.from({ length: Math.ceil(seeds.length / seedsAtOnce) }, (_, i) => {
    const chunk = new Set(seeds.slice(i * seedsAtOnce, (i + 1) * seedsAtOnce))
    return open.filter(({ seed }) => chunk.has(seed))
  })
}

/** Only the results that belong to these jobs, and how many seeds are complete. */
export function getFinished(jobs: readonly Job[], done: readonly JobResult[]): { results: JobResult[]; seeds: number } {
  const wanted = new Set(jobs.map(getKey))
  const results = done.filter(({ job }) => wanted.has(getKey(job)))
  const played = new Set(results.map(({ job }) => getKey(job)))
  const open = new Set(jobs.filter((job) => !played.has(getKey(job))).map(({ seed }) => seed))
  return { results, seeds: new Set(jobs.map(({ seed }) => seed)).size - open.size }
}
