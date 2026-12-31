import { getMasteryRoom } from './mastery'
import {
  FIRST_PEOPLE_LIMIT,
  KEY_GROWTH,
  MAX_SKILL,
  MAX_STAT,
  MIN_SKILL,
  POTENTIAL_FULL_DAYS,
  POTENTIAL_GUESS_WIDTH,
} from '../data/config'
import { POTENTIAL_RANKS, type PotentialRank } from '../data/potentialRanks'
import { RECRUIT_GROWTH_RARITY } from '../data/recruits'
import { POTENTIAL_ERROR, TALENT_SPEED } from '../data/skillCurves'
import type { FactoryManager, GameState, StaffPotential } from '../types/game'
import { readCurve } from './decision'
import { createRolls } from './rng'
import { isFeatureOn } from './switches'

/**
 * How far a person can grow, for everyone in the game who learns. The limit is fixed when the
 * person is created and stays hidden. Only the engine may read it: the UI and everyone in the
 * game go through `getPotentialGuess`. How well somebody is known is kept in `insight.ts`.
 */

interface Person {
  skills: Readonly<Partial<Record<string, number>>>
  potential?: StaffPotential | null
  level?: number
}

/** People in a factory have one skill, and the staff has several. */
export const withOneSkill = ({ skill, potential }: { skill: number; potential?: StaffPotential | null }): Person => ({
  skills: { skill },
  potential,
})

/** Their best skill is at the limit, so learning brings them little more. Everybody can see that. */
export const hasReachedLimit = ({ skills, potential }: Person): boolean =>
  !!potential && Math.max(0, ...Object.values(skills).map((value) => value ?? 0)) >= potential.limit

/** No skill grows past this. People without a potential have no limit of their own. */
export const getSkillLimit = ({ potential, level }: Pick<Person, 'potential' | 'level'>): number =>
  Math.min(MAX_STAT, (potential?.limit ?? MAX_SKILL) + getMasteryRoom(level ?? 1))

/** A skill after it grew by `gain`. What someone already has is never taken away. */
export const growSkill = (person: Pick<Person, 'potential' | 'level'>, value: number, gain: number): number =>
  Math.max(value, Math.min(getSkillLimit(person), value + gain))

/** How much more than others somebody gets out of a level. */
export const getTalentSpeed = (person: Pick<Person, 'potential'>): number =>
  person.potential ? readCurve(TALENT_SPEED, person.potential.limit) : 1

/**
 * All skills after a level. What a skill at its limit cannot use goes to the others in equal
 * parts, so somebody becomes complete with time and no level is ever wasted.
 */
export function growSkills<T extends string>(
  person: Pick<Person, 'potential' | 'level'>,
  skills: Readonly<Partial<Record<T, number>>>,
  gains: Readonly<Partial<Record<T, number>>>,
): Partial<Record<T, number>> {
  const speed = getTalentSpeed(person)
  const next: Partial<Record<T, number>> = { ...skills }
  const limit = getSkillLimit(person)
  let rest = 0
  const give = (skill: T, gain: number) => {
    const before = next[skill] ?? MIN_SKILL
    const after = growSkill(person, before, gain)
    next[skill] = after
    rest += gain - (after - before)
  }
  const ids = Object.keys(gains) as T[]
  for (const skill of ids) give(skill, (gains[skill] ?? 0) * speed)
  // Each round fills at least one skill, or uses up all that is left.
  for (let round = 0; round < ids.length && rest > 1e-9; round++) {
    const open = ids.filter((skill) => (next[skill] ?? 0) < limit)
    if (open.length === 0) break
    const share = rest / open.length
    rest = 0
    for (const skill of open) give(skill, share)
  }
  return next
}

/** Everyone can see by now that this person can become a master. */
export const isGemShown = (potential: StaffPotential | null | undefined, share: number): boolean =>
  (getPotentialGuess({ skills: {}, potential }, share)?.low ?? 0) >= (POTENTIAL_RANKS.at(-1)?.from ?? MAX_SKILL)

/** What someone made up from their id can reach. Most have little room to grow, and few have a lot. */
export function getBornPotential({ id, skill }: Pick<FactoryManager, 'id' | 'skill'>, most = MAX_SKILL): StaffPotential {
  const roll = createRolls(`potential-${id}`)
  const growth = KEY_GROWTH.min + (KEY_GROWTH.max - KEY_GROWTH.min) * roll() ** RECRUIT_GROWTH_RARITY
  return { limit: Math.round(Math.max(skill, Math.min(most, skill + growth))), guessAt: roll() }
}

/** Nobody who is there on the first day can reach the top, or the start would be too easy. */
export const getFirstPotential = (person: Pick<FactoryManager, 'id' | 'skill'>): StaffPotential =>
  getBornPotential(person, FIRST_PEOPLE_LIMIT)

// What others know -----------------------------------------------------------------------

/** From 0 for a stranger to 1 for someone whose limit is known. Without hidden sides it always is. */
export const getPotentialShare = ({ insight }: Pick<GameState, 'insight'>, id: string): number =>
  isFeatureOn('hiddenSides') ? Math.min(1, (insight.watched[id] ?? 0) / POTENTIAL_FULL_DAYS) : 1

export interface PotentialGuess {
  low: number
  high: number
  /** The best skill cannot grow any more. */
  reached: boolean
}

const getBest = ({ skills }: Person): number => Math.max(0, ...Object.values(skills).map((value) => value ?? 0))

/**
 * What the player may know. The limit always lies inside, and the guess only gets narrower.
 * `share` is how much of the way somebody got. Null for people without a limit.
 */
export function getPotentialGuess(person: Person, share = 0): PotentialGuess | null {
  const { potential } = person
  if (!potential) return null
  const { limit, guessAt } = potential
  const best = getBest(person)
  if (best >= limit) return { low: best, high: best, reached: true }
  const width = POTENTIAL_GUESS_WIDTH * (1 - share)
  return {
    low: Math.max(Math.ceil(best), Math.floor(limit - guessAt * width)),
    high: Math.min(MAX_SKILL, Math.ceil(limit + (1 - guessAt) * width)),
    reached: false,
  }
}

/**
 * What somebody who knows people would say after a talk. It is one clear answer, also when it is
 * wrong. Always the same for the same two people, so that asking again brings nothing.
 */
export function judgePotential(judgeId: string, skill: number, personId: string, limit: number): number {
  const roll = createRolls(`judge-${judgeId}/${personId}`)
  const luck = roll() + roll() + roll() - 1.5
  const guess = limit + luck * 2 * readCurve(POTENTIAL_ERROR, skill)
  return Math.round(Math.min(MAX_SKILL, Math.max(MIN_SKILL, guess)))
}

export const getPotentialRank = (limit: number): PotentialRank =>
  POTENTIAL_RANKS.findLast(({ from }) => limit >= from) ?? POTENTIAL_RANKS[0]!
