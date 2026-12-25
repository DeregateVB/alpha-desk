import { HELP_PULL, HELP_RANK } from '../data/config'
import { decide, type Leanings } from './decision'

/**
 * Whom a helper helps, such as a desk leader who backs a trader. It is a choice like any
 * other. The job brings its own idea of what help is worth to each person. What is the same
 * for all jobs is how somebody can lean: toward the best, or toward whoever gets little.
 */
export interface Candidate {
  id: string
  /** What the next part of the help really brings with this person. */
  value: number
  /** What it wrongly seems to bring on top. */
  temptation?: number
  /** How good they are, on any scale. */
  quality: number
  /** Parts of the help they get already. */
  helped: number
  /** The helper has them in front of them now, so they cannot overlook them. */
  isKnown?: boolean
}

export interface HelpChoice {
  id: string
  /** What spoke for it most: a `Reason` of `decide`, or `even` for somebody who shares. */
  reason: string
}

/** Below 0 for whoever is weakest and gets nothing, and above it for the best who gets a lot already. */
function getStarLean({ quality, helped }: Candidate, people: readonly Candidate[]): number {
  const qualities = people.map((person) => person.quality)
  const [low, high] = [Math.min(...qualities), Math.max(...qualities)]
  const rank = high > low ? (2 * (quality - low)) / (high - low) - 1 : 0
  const usual = people.reduce((sum, person) => sum + person.helped, 0) / people.length
  const extra = Math.min(1, Math.max(-1, (helped - usual) / Math.max(1, usual)))
  return HELP_PULL * (HELP_RANK * rank + (1 - HELP_RANK) * extra)
}

/** Who gets the next part of the help. Null if nobody seems worth it. */
export function chooseWhom(
  rngState: number,
  people: readonly Candidate[],
  skill: number,
  leanings: Leanings,
): { rngState: number; picked: HelpChoice | null } {
  if (people.length === 0) return { rngState, picked: null }
  const scale = Math.max(...people.map(({ value }) => Math.abs(value)))
  const leans = people.map((person) => getStarLean(person, people))
  // Counted from whoever they like least, so that a taste never keeps them from helping at all.
  const least = (leanings.stars ?? 0) < 0 ? Math.max(...leans) : Math.min(...leans)
  const { rngState: after, picked } = decide(
    rngState,
    people.map((person, i) => ({
      choice: person.id,
      value: person.value,
      scale,
      temptation: person.temptation,
      isKnown: person.isKnown,
      leans: { stars: (leans[i] ?? 0) - least },
    })),
    skill,
    leanings,
  )
  if (!picked) return { rngState: after, picked: null }
  const shares = picked.reason === 'stars' && (leanings.stars ?? 0) < 0
  return { rngState: after, picked: { id: picked.choice, reason: shares ? 'even' : picked.reason } }
}
