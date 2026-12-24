import * as actions from '../src/engine/actions'
import { getCeoCandidates, getGradeId, getKeyCandidates } from '../src/engine/candidates'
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

/** Someone with exactly this grade, where only the work of a person matters. */
export const asPerson = (grade: PersonGrade): FactoryManager => ({ ...grade, name: grade.id })
