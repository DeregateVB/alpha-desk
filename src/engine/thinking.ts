import { CLUE_DEPTH, CLUE_NOTICE, JUDGMENT_ERROR, SELF_KNOWLEDGE } from '../data/skillCurves'
import { STUDY_ERROR, STUDY_LOOKS, TOO_SURE } from '../data/config'
import { readCurve } from './curve'
import { hashText, nextGaussian, nextUniform } from './rng'

/**
 * How a person thinks something through. What there is to see goes in as clues, and what
 * they believe comes out, with every step on the way. It knows no job, no market and no
 * game state, so any decision in the game can use it, and it can be made faster alone.
 *
 * Skill never decides whether an opinion is right. It decides how they think:
 *
 *   1. which clues come to their mind at all
 *   2. whether they take a clue as it looks at first, or think on
 *   3. how well they add it all up
 *   4. how well they know what they do not know
 *
 * The luck follows from `key`, so the same person thinks the same about the same thing
 * until the key changes. Nothing about an opinion is saved.
 */

export interface Clue {
  id: string
  /** What it really means. */
  value: number
  /** What it seems to mean at first. The same as `value` if there is nothing to get wrong. */
  glance: number
  /** Their skill for this kind of clue, up to 99. */
  skill: number
  /** How rarely people think of it: 0 = everyone does, 1 = as `CLUE_NOTICE` says, more = rarer. */
  hardness: number
}

/** Something that only seems to be there. The skilled see through it. */
export interface Trap {
  id: string
  value: number
}

export interface Thinker {
  /** For adding it all up, up to 99. */
  skill: number
  /** For knowing how much they really know, up to 99. */
  selfKnowledge: number
  /** What a usual mistake is a share of. */
  scale: number
  /** What they expect if they know nothing. */
  usual: number
  /** Whether they have taken their time for it. */
  isStudied: boolean
  /** How closely they study it. 1 for most people. */
  care?: number
}

export interface Opinion {
  believed: number
  /** The part of it that is not there at all. */
  tempted: number
  /** What they took each clue for. A clue that never came to their mind is missing. */
  read: Readonly<Record<string, number>>
  /** From 0 to 1: how much of the matter they really understand. */
  knows: number
  /** From 0 to 1: how much they think they do. */
  sure: number
}

/** Chance that a clue comes to somebody's mind. A closer look is like looking more than once. */
export const getNoticeChance = (skill: number, hardness: number, isStudied: boolean, care = 1): number =>
  1 - (1 - readCurve(CLUE_NOTICE, skill) ** hardness) ** (isStudied ? STUDY_LOOKS * care : 1)

/** What somebody makes of the clues before anything fools them. */
export interface Thought extends Pick<Opinion, 'read' | 'knows' | 'sure'> {
  sum: number
  assumed: number
  slip: number
  usual: number
}

export const think = (key: string, thinker: Thinker, clues: readonly Clue[], traps: readonly Trap[] = []): Opinion =>
  addTraps(thinkClues(key, thinker, clues), traps)

/** The last step, on its own because the same thought with other traps is a common question. */
export function addTraps({ sum, assumed, slip, usual, read, knows, sure }: Thought, traps: readonly Trap[]): Opinion {
  const trapped = traps.reduce((total, { value }) => total + value, 0)
  return {
    // Whoever knows that they know little does not trust a number that looks great.
    believed: usual + (sum + assumed + trapped + slip - usual) * sure,
    tempted: trapped * sure,
    read,
    knows,
    sure,
  }
}

export function thinkClues(
  key: string,
  { skill, selfKnowledge, scale, usual, isStudied, care = 1 }: Thinker,
  clues: readonly Clue[],
): Thought {
  const luck = hashText(`${key}:`)
  const read: Record<string, number> = {}
  let sum = 0
  let understood = 0
  let all = 0
  let missed = 0
  for (const { id, value, glance, skill: clueSkill, hardness } of clues) {
    if (value === 0 && glance === 0) continue
    all += hardness
    if (nextUniform(hashText(id, luck)).value >= getNoticeChance(clueSkill, hardness, isStudied, care)) {
      missed += hardness
      continue
    }
    const depth = readCurve(CLUE_DEPTH, clueSkill)
    read[id] = value + (glance - value) * (1 - depth)
    sum += read[id]
    understood += hardness * depth
  }
  const error = readCurve(JUDGMENT_ERROR, skill)
  // What they did not look at is as usual, as far as they know.
  const assumed = all > 0 ? (usual * missed) / all : 0
  const slip = scale * error * (isStudied ? STUDY_ERROR / care : 1) * nextGaussian(hashText('sum', luck)).value
  const knows = (all > 0 ? understood / all : 1) * (1 - error)
  const sure = knows + Math.max(0, TOO_SURE - knows) * (1 - readCurve(SELF_KNOWLEDGE, selfKnowledge))
  return { sum, assumed, slip, usual, read, knows, sure }
}
