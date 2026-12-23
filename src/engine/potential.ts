import {
  MAX_SKILL,
  MAX_STAFF_LEVEL,
  POTENTIAL_GUESS_WIDTH,
  POTENTIAL_KNOWN_LEVEL,
} from '../data/config'
import type { StaffCandidate, StaffMember } from '../types/game'

/**
 * How far a person can grow. The limit is fixed when the person is created and
 * stays hidden. Only the engine may read it: the UI and everyone in the game go
 * through `getPotentialGuess`.
 */

type Person = Pick<StaffCandidate, 'skills' | 'potential'>

/** No skill grows past this. People without a potential have no limit of their own. */
export const getSkillLimit = ({ potential }: Person): number => potential?.limit ?? MAX_SKILL

/** A skill after it grew by `gain`. What someone already has is never taken away. */
export const growSkill = (person: Person, value: number, gain: number): number =>
  Math.max(value, Math.min(getSkillLimit(person), value + gain))

export interface PotentialGuess {
  low: number
  high: number
  /** The best skill cannot grow any more. */
  reached: boolean
}

/**
 * How unsure the guess is, in skill points. A person shows it with each level, or
 * somebody gets to know them well enough before. `insight` runs from 0 to 1.
 */
export const getGuessWidth = (level: number, insight = 0): number =>
  POTENTIAL_GUESS_WIDTH *
  Math.max(
    0,
    1 - Math.max(insight, (level - 1) / (Math.min(POTENTIAL_KNOWN_LEVEL, MAX_STAFF_LEVEL) - 1)),
  )

/**
 * What the player may know. The limit always lies inside, and with every level
 * the guess only gets narrower. Null for people without a limit.
 */
export function getPotentialGuess(
  person: Person & Partial<StaffMember>,
  insight = 0,
): PotentialGuess | null {
  const { potential, level = 1 } = person
  if (!potential) return null
  const { limit, guessAt } = potential
  const best = Math.max(0, ...Object.values(person.skills))
  if (best >= limit) return { low: best, high: best, reached: true }
  const width = getGuessWidth(level, insight)
  return {
    low: Math.max(Math.ceil(best), Math.floor(limit - guessAt * width)),
    high: Math.min(MAX_SKILL, Math.ceil(limit + (1 - guessAt) * width)),
    reached: false,
  }
}
