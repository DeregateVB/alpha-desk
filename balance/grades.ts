import * as actions from '../src/engine/actions'
import { getCeoCandidates, getGradeId, getKeyCandidates } from '../src/engine/candidates'
import { getModelId } from '../src/engine/applicants'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { getJobSeekers } from '../src/engine/recruits'
import { createStaffMember } from '../src/engine/staffMember'
import { MANAGER_SLOT } from '../src/engine/keyPeople'
import type { FactoryManager, GameState, PersonGrade } from '../src/types/game'

/**
 * People of the company are made up anew in each game, so nobody can be named in advance. These
 * are the normal actions, which also take the id of a grade and hire who has it in this game.
 */
const find = (people: readonly FactoryManager[], id: string): string =>
  people.find((person) => getGradeId(person.id) === id)?.id ?? id

export const hireManager = (state: GameState, id: string, siteId?: number) =>
  actions.hireManager(state, find(getKeyCandidates(state, MANAGER_SLOT, siteId), id), siteId)

export const hireKeyPerson = (state: GameState, slot: string, id: string, siteId?: number) =>
  actions.hireKeyPerson(state, slot, find(getKeyCandidates(state, slot, siteId), id), siteId)

export const hireCeo = (state: GameState, companyId: string, id: string) =>
  actions.hireCeo(state, companyId, find(getCeoCandidates(state), id))

/** Hires whoever is like this model of `STAFF_CANDIDATES` in this game. */
export const hireLike = (state: GameState, id: string) =>
  actions.hireStaff(state, getJobSeekers(state).find(({ person }) => getModelId(person.id) === id)?.person.id ?? id)

/** The same, but then they are exactly like the model, with its id. For tests that need to know who it is. */
export function hireModel(state: GameState, id: string): actions.ActionResult {
  const model = STAFF_CANDIDATES.find((candidate) => candidate.id === id)
  const result = hireLike(state, id)
  if (!result.ok || !model) return result
  const staff = result.state.staff.map((member) =>
    getModelId(member.id) === id ? { ...createStaffMember(model), skillPlan: member.skillPlan } : member)
  return { ok: true, state: { ...result.state, staff } }
}

/** Someone with exactly this grade, where only the work of a person matters. */
export const asPerson = (grade: PersonGrade): FactoryManager => ({ ...grade, name: grade.id })
