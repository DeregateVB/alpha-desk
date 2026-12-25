import { HELP_PULL, HELP_RANK } from '../data/config'
import type { Backing, GameState } from '../types/game'
import { decide, type Leanings } from './decision'
import { nextUniform } from './rng'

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
  /** Set for something that is no person, such as work of their own. How much it goes in each direction. */
  leans?: Leanings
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
  const colleagues = people.filter((person) => !person.leans)
  const leans = colleagues.map((person) => getStarLean(person, colleagues))
  // Counted from whoever they like least, so that a taste never keeps them from helping at all.
  const least = leans.length === 0 ? 0 : (leanings.stars ?? 0) < 0 ? Math.max(...leans) : Math.min(...leans)
  const { rngState: after, picked } = decide(
    rngState,
    people.map((person) => ({
      choice: person.id,
      value: person.value,
      scale,
      temptation: person.temptation,
      isKnown: person.isKnown,
      leans: person.leans ?? { stars: (leans[colleagues.indexOf(person)] ?? 0) - least },
    })),
    skill,
    leanings,
  )
  if (!picked) return { rngState: after, picked: null }
  const shares = picked.reason === 'stars' && (leanings.stars ?? 0) < 0
  return { rngState: after, picked: { id: picked.choice, reason: shares ? 'even' : picked.reason } }
}

// Attention in parts ---------------------------------------------------------------------

/** Who has how many parts of somebody's attention. */
export type Parts = Record<string, Backing>

export const countParts = (parts: Parts): number => Object.values(parts).reduce((sum, { units }) => sum + units, 0)

function takeOne(parts: Parts, id: string): Parts {
  const { [id]: before, ...others } = parts
  return before && before.units > 1 ? { ...parts, [id]: { ...before, units: before.units - 1 } } : others
}

/**
 * One look at who gets the attention. `parts` holds only what still makes sense. The helper
 * thinks again about one part, whoever has it, and then gives away all that is free. So it
 * changes step by step, and who looks more often notices sooner that something has changed.
 */
export function reviewParts(
  start: number,
  parts: Parts,
  attention: number,
  tick: number,
  getCandidates: (parts: Parts, known: string | null) => Candidate[],
  skill: number,
  leanings: Leanings,
): { rngState: number; parts: Parts } {
  const before = parts
  let rngState = start
  let known: string | null = null
  if (countParts(parts) >= attention) {
    const roll = nextUniform(rngState)
    rngState = roll.rngState
    let at = roll.value * countParts(parts)
    known = Object.entries(parts).find(([, { units }]) => (at -= units) < 0)?.[0] ?? null
    if (known) parts = takeOne(parts, known)
  }
  while (countParts(parts) < attention) {
    const { rngState: after, picked } = chooseWhom(rngState, getCandidates(parts, known), skill, leanings)
    rngState = after
    // Sees nobody worth it now, and looks again next time.
    if (!picked) break
    const { id, reason } = picked
    // Whoever keeps their only part has had it all along.
    const sinceTick = parts[id]?.sinceTick ?? before[id]?.sinceTick ?? tick
    parts = { ...parts, [id]: { units: (parts[id]?.units ?? 0) + 1, sinceTick, reason } }
  }
  return { rngState, parts }
}

const without = <T>(people: Record<string, T>, personId: string): Record<string, T> =>
  Object.fromEntries(Object.entries(people).filter(([id]) => id !== personId))

/** For people who leave: nobody helps them any more, and they help nobody. */
export function forgetHelp(state: GameState, personId: string): GameState {
  const desks = Object.fromEntries(
    Object.entries(state.backing.desks).map(([id, desk]) => [id, { ...desk, traders: without(desk.traders, personId) }]),
  )
  const people = Object.fromEntries(
    Object.entries(without(state.attention.people, personId)).map(([id, plan]) => [
      id,
      { ...plan, parts: without(plan.parts, personId), together: without(plan.together, personId) },
    ]),
  )
  return { ...state, backing: { ...state.backing, desks }, attention: { ...state.attention, people } }
}
