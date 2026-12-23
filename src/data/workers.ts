import type { WorkerTier } from '../types/game'

/**
 * Ordinary workers are a number per tier, lowest tier first. Output and wage are
 * relative to someone newly hired. Training moves people up one tier. Append a
 * tier at the top, or delete one: its people then count as newly hired.
 */
export const WORKER_TIERS: readonly [WorkerTier, ...WorkerTier[]] = [
  { id: 'helper', name: 'Helper', output: 1, wage: 1, courseCost: 0 },
  { id: 'trained', name: 'Trained', output: 1.15, wage: 1.08, courseCost: 1_500 },
  { id: 'skilled', name: 'Skilled', output: 1.35, wage: 1.2, courseCost: 3_000 },
  { id: 'expert', name: 'Expert', output: 1.6, wage: 1.4, courseCost: 6_000 },
]
