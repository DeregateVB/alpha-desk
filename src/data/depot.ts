import { lastsTicks } from './pace'

/** How far back the curves of the depot go. Another one is one more entry. */
export interface DepotRange {
  id: string
  /** Ticks between two points. */
  every: number
  points: number
  /** Never forgets the start: when it is full, every second point goes and the steps get longer. */
  isEndless?: true
}

export const DEPOT_RANGES: readonly DepotRange[] = [
  { id: 'minutes', every: lastsTicks('moment'), points: 100 },
  { id: 'hour', every: lastsTicks('short', 0.6), points: 100 },
  { id: 'hours', every: lastsTicks('medium', 0.5), points: 96 },
  { id: 'all', every: lastsTicks('short', 0.6), points: 120, isEndless: true },
]
