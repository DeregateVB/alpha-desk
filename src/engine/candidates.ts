import {
  GRADE_SKILL_SPREAD,
  GRADE_WAGE_PER_SKILL,
  MAX_SKILL,
  MIN_SKILL,
  TICKS_PER_DAY,
  VISITOR_STAY_DAYS,
} from '../data/config'
import { KEY_GRADES } from '../data/keyPeople'
import { CEO_GRADES } from '../data/management'
import { MANAGER_GRADES } from '../data/managers'
import { LEADER_CHARACTER, LEADER_GRADES, LEAST_LEANING } from '../data/regions'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import type { CeoCandidate, FactoryManager, GameState, PersonGrade } from '../types/game'
import type { Leanings } from './decision'
import { getMainCompany } from './factory'
import { getKeyPeople, getKeyPersonIn, MANAGER_SLOT } from './keyPeople'
import { getSlotRegion } from './regions'
import { hashText, nextUniform } from './rng'
import { getSubsidiaries } from './subsidiaries'
import { getTalents } from './talents'

/**
 * Who can be hired for the jobs in a factory, and to run a subsidiary. The data only says how
 * good people are. Who they are follows from the seed of the game, so every game has others,
 * and nothing is saved. There is always someone free of each grade,
 * and one visitor per job who moves on after a while. Visitors are what makes it worth
 * coming back: with enough patience, someone with great traits shows up.
 */

const NUMBER_SIGN = '~'
/** Visitors are numbered from here, far above the people who are always there. */
const FIRST_VISITOR = 1_000

/** In the number of someone who belongs to one game. People from older saves have none. */
const GAME_SIGN = '-'

export const getGradeId = (id: string): string => id.split(NUMBER_SIGN)[0] ?? id

/** Rolls that follow from a text alone, so they are the same whenever somebody asks. */
function createRolls(text: string): () => number {
  let rngState = hashText(text)
  return () => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
}

/** Someone of this grade. The same person is offered until somebody hires them. */
function createPerson(grade: PersonGrade, seed: number, number: number): FactoryManager {
  const id = `${grade.id}${NUMBER_SIGN}${seed.toString(36)}${GAME_SIGN}${number}`
  const roll = createRolls(id)
  const pick = (names: readonly string[]) => names[Math.floor(roll() * names.length)] ?? ''
  const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
  const change = Math.round(GRADE_SKILL_SPREAD * (2 * roll() - 1))
  const skill = Math.min(MAX_SKILL, Math.max(MIN_SKILL, grade.skill + change))
  const wage = grade.salaryAnnual * (1 + GRADE_WAGE_PER_SKILL * (skill - grade.skill))
  return { id, name, skill, salaryAnnual: Math.round(wage / 1_000) * 1_000 }
}

/** Everyone who works in the player's factory or runs one of the subsidiaries. */
function getEmployedIds(state: GameState): ReadonlySet<string> {
  const factory = getMainCompany(state)?.factory
  return new Set([
    ...(factory ? getKeyPeople(factory).map(({ id }) => id) : []),
    ...getSubsidiaries(state).flatMap(({ company }) => company.management?.ceo.id ?? []),
  ])
}

function getGrades(slot: string): readonly PersonGrade[] {
  if (slot === MANAGER_SLOT) return MANAGER_GRADES
  return getSlotRegion(slot) ? LEADER_GRADES : (KEY_GRADES[slot] ?? [])
}

/** The character of a leader: what they are drawn to when they choose. It never changes. */
export function getLeaderLeanings({ id }: Pick<FactoryManager, 'id'>): Leanings {
  const number = id.split(NUMBER_SIGN)[1]
  if (!number?.includes(GAME_SIGN)) {
    return LEADER_GRADES.find((grade) => grade.id === getGradeId(id))?.leanings ?? {}
  }
  const roll = createRolls(`character-${id}`)
  return Object.fromEntries(
    Object.entries(LEADER_CHARACTER)
      .map(([leaning, most]) => [leaning, Math.round(10 * most * (2 * roll() - 1)) / 10] as const)
      .filter(([, amount]) => Math.abs(amount) >= LEAST_LEANING),
  )
}

/** One CEO per grade, the least skilled first. Nobody runs two companies at once. */
export const getCeoCandidates = ({ seed }: Pick<GameState, 'seed'>): CeoCandidate[] =>
  CEO_GRADES.map((grade) => {
    const person = createPerson(grade, seed, 1)
    return { ...person, boldness: createRolls(`boldness-${person.id}`)() }
  }).sort((a, b) => a.skill - b.skill)

/**
 * One person per grade, the lowest first. Whoever has the job now stands in for their
 * grade. `siteId` is the plant, for a job that every plant has.
 */
export function getKeyCandidates(state: GameState, slot: string, siteId?: number): FactoryManager[] {
  const factory = getMainCompany(state)?.factory
  const current = factory && getKeyPersonIn(factory, slot, siteId)
  const employed = getEmployedIds(state)
  return getGrades(slot).map((grade) => {
    if (current && getGradeId(current.id) === grade.id) return current
    let number = 1
    let candidate = createPerson(grade, state.seed, number)
    while (employed.has(candidate.id)) candidate = createPerson(grade, state.seed, ++number)
    return candidate
  })
}

export interface Visitor {
  person: FactoryManager
  leavesInDays: number
}

/** Someone who looks for this job only now. It follows from the time, so nothing is saved. */
export function getVisitor(state: GameState, slot: string): Visitor | null {
  const stay = VISITOR_STAY_DAYS * TICKS_PER_DAY
  const grades = getGrades(slot)
  // Each job has its own rhythm, so that they do not all change at once.
  const time = state.tick + (hashText(slot) % stay)
  const number = FIRST_VISITOR + Math.floor(time / stay)
  const grade = grades[hashText(`${slot}${NUMBER_SIGN}${state.seed}${NUMBER_SIGN}${number}`) % grades.length]
  if (!grade) return null
  const person = createPerson(grade, state.seed, number)
  if (getEmployedIds(state).has(person.id)) return null
  return { person, leavesInDays: Math.ceil((stay - (time % stay)) / TICKS_PER_DAY) }
}

/** Everyone who can be hired for a job now. */
export const getApplicants = (state: GameState, slot: string, siteId?: number): FactoryManager[] => {
  const visitor = getVisitor(state, slot)
  const factory = getMainCompany(state)?.factory
  return [
    ...getKeyCandidates(state, slot, siteId),
    ...(visitor ? [visitor.person] : []),
    ...(factory ? getTalents(factory, slot) : []),
  ]
}
