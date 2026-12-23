import {
  STAND_IN_SKILL_SPREAD,
  STAND_IN_WAGE_PER_SKILL,
  MAX_SKILL,
  MIN_SKILL,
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
import { getSubsidiaries } from './subsidiaries'

/** Who can be hired for the jobs in a factory. There is always someone free of each grade. */

const NUMBER_SIGN = '~'

const getModelId = (id: string): string => id.split(NUMBER_SIGN)[0] ?? id

/** FNV-1a: the same number for the same text, always. */
const hashText = (text: string): number =>
  [...text].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0, 0x811c9dc5)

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
  const models = getModels(slot)
  return models.map((model) => {
    if (current && getModelId(current.id) === model.id) return current
    let candidate = model
    for (let number = 2; employed.has(candidate.id); number++) candidate = createStandIn(model, number)
    return candidate
  })
}
