/**
 * The letter for how far somebody can grow. Only a label: what counts is the limit itself, so
 * ranks can be added, moved or deleted at any time without touching a save.
 */
export interface PotentialRank {
  id: string
  /** The lowest limit that still has this rank. */
  from: number
  description: string
}

/** The lowest first. The first one has to start at 0. */
export const POTENTIAL_RANKS: readonly PotentialRank[] = [
  { id: 'F', from: 0, description: 'Has nothing left to learn.' },
  { id: 'E', from: 35, description: 'Fine for simple work, and not for more.' },
  { id: 'D', from: 48, description: 'Can become a solid worker.' },
  { id: 'C', from: 58, description: 'Can become good at the job.' },
  { id: 'B', from: 68, description: 'Can become one of the best in most firms.' },
  { id: 'A', from: 80, description: 'Can get close to the very top.' },
  { id: 'S', from: 90, description: 'Can become a master. You meet very few of them.' },
]
