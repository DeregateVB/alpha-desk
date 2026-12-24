import {
  STAND_IN_SKILL_SPREAD,
  STAND_IN_WAGE_PER_SKILL,
  MAX_SKILL,
  MIN_SKILL,
  TICKS_PER_DAY,
  VISITOR_STAY_DAYS,
} from '../data/config'
import { KEY_CANDIDATES } from '../data/keyPeople'
import { MANAGER_CANDIDATES } from '../data/managers'
import { LEADER_CANDIDATES } from '../data/regions'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import type { FactoryManager, GameState } from '../types/game'
import type { Leanings } from './decision'
import { getMainCompany } from './factory'
import { getKeyPeople, getKeyPersonIn, MANAGER_SLOT } from './keyPeople'
import { getSlotRegion } from './regions'
import { hashText } from './rng'
import { getSubsidiaries } from './subsidiaries'
import { getTalents } from './talents'

/**
 * Who can be hired for the jobs in a factory. There is always someone free of each grade,
 * and one visitor per job who moves on after a while. Visitors are what makes it worth
 * coming back: with enough patience, someone with great traits shows up.
 */

const NUMBER_SIGN = '~'
/** Visitors are numbered from here, far above the people who are always there. */
const FIRST_VISITOR = 1_000

const getModelId = (id: string): string => id.split(NUMBER_SIGN)[0] ?? id

/**
 * Someone else of the same grade. Made up from the number alone, so nothing has to be
 * saved and the same person is offered until somebody hires them.
 */
function createStandIn(model: FactoryManager, number: number): FactoryManager {
  const id = `${model.id}${NUMBER_SIGN}${number}`
  const seed = hashText(id)
  const change = (seed % (2 * STAND_IN_SKILL_SPREAD + 1)) - STAND_IN_SKILL_SPREAD
  const skill = Math.min(MAX_SKILL, Math.max(MIN_SKILL, model.skill + change))
  const wage = model.salaryAnnual * (1 + STAND_IN_WAGE_PER_SKILL * (skill - model.skill))
  const first = FIRST_NAMES[(seed >>> 8) % FIRST_NAMES.length]
  const last = LAST_NAMES[(seed >>> 16) % LAST_NAMES.length]
  return { id, name: `${first} ${last}`, skill, salaryAnnual: Math.round(wage / 1_000) * 1_000 }
}

/** Everyone who works in the player's factory or runs one of the subsidiaries. */
function getEmployedIds(state: GameState): ReadonlySet<string> {
  const factory = getMainCompany(state)?.factory
  return new Set([
    ...(factory ? getKeyPeople(factory).map(({ id }) => id) : []),
    ...getSubsidiaries(state).flatMap(({ company }) => company.management?.ceo.id ?? []),
  ])
}

function getModels(slot: string): readonly FactoryManager[] {
  if (slot === MANAGER_SLOT) return MANAGER_CANDIDATES
  return getSlotRegion(slot) ? LEADER_CANDIDATES : (KEY_CANDIDATES[slot] ?? [])
}

/** The character of a leader. See `LEADER_CANDIDATES`. */
export const getLeaderLeanings = ({ id }: Pick<FactoryManager, 'id'>): Leanings =>
  LEADER_CANDIDATES.find((model) => model.id === getModelId(id))?.leanings ?? {}

/**
 * One person per grade, the lowest first. Whoever has the job now stands in for their
 * grade. `siteId` is the plant, for a job that every plant has.
 */
export function getKeyCandidates(state: GameState, slot: string, siteId?: number): FactoryManager[] {
  const factory = getMainCompany(state)?.factory
  const current = factory && getKeyPersonIn(factory, slot, siteId)
  const employed = getEmployedIds(state)
  return getModels(slot).map((model) => {
    if (current && getModelId(current.id) === model.id) return current
    let candidate = model
    for (let number = 2; employed.has(candidate.id); number++) candidate = createStandIn(model, number)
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
  const models = getModels(slot)
  // Each job has its own rhythm, so that they do not all change at once.
  const time = state.tick + (hashText(slot) % stay)
  const number = FIRST_VISITOR + Math.floor(time / stay)
  const model = models[hashText(`${slot}${NUMBER_SIGN}${number}`) % models.length]
  if (!model) return null
  const person = createStandIn(model, number)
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
