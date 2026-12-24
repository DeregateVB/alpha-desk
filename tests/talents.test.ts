import { afterEach, expect, test } from 'vitest'
import { createTestFactory, unwrap } from '../balance/setups'
import { INSIGHT_FULL_DAYS, TALENT_ROOM, TICKS_PER_DAY } from '../src/data/config'
import { dismissKeyPerson, setDepartmentBudget } from '../src/engine/actions'
import { hireKeyPerson, hireManager } from '../balance/grades'
import { getApplicants } from '../src/engine/candidates'
import { getMainCompany } from '../src/engine/factory'
import { getKeyPersonIn, MANAGER_SLOT } from '../src/engine/keyPeople'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { setSwitchedOff } from '../src/engine/switches'
import { findTalents, getTalentChance, getTalents } from '../src/engine/talents'
import { createWorkers } from '../src/engine/workforce'
import type { GameState } from '../src/types/game'

afterEach(() => setSwitchedOff())

const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}

function start(officerId = 'training-asha', workers = 400): GameState {
  const factory = createTestFactory(3, { industryId: 'car-parts', lines: 20, tierId: 'plant', managerId: 'manager-raul', budget: 50_000 })
  const { id, company } = main(factory)
  const state = { ...factory, companies: { ...factory.companies, [id]: { ...company, workers: createWorkers(workers) } } }
  return unwrap(hireKeyPerson(state, 'training', officerId))
}

/** Only the talents move on, so nothing else can explain a result. */
function search(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) {
    state = findTalents({ ...state, tick: state.tick + TICKS_PER_DAY }, 0.05, getModifiers(state))
  }
  return state
}

const people = (state: GameState) => main(state).factory.talents.people
const countFound = (state: GameState) => state.journal.filter(({ kind }) => kind === 'talentFound').length

test('a better officer and more workers find more talents', () => {
  expect(getTalentChance(start('training-asha'))).toBeGreaterThan(getTalentChance(start('training-tom')))
  expect(getTalentChance(start('training-asha', 400))).toBeGreaterThan(getTalentChance(start('training-asha', 20)))
  expect(getTalentChance(start('training-tom'))).toBeGreaterThan(0)
  expect(countFound(search(start(), 4_000))).toBeGreaterThan(3)
})

test('it takes an officer of its own and courses', () => {
  expect(getTalentChance(unwrap(dismissKeyPerson(start(), 'training')))).toBe(0)
  expect(getTalentChance(unwrap(setDepartmentBudget(start(), 'training', 0)))).toBe(0)
  setSwitchedOff(['task:findTalent'])
  expect(getTalentChance(start())).toBe(0)
})

test('only a few wait, and everyone is known well', () => {
  const state = search(start(), 6_000)
  expect(people(state)).toHaveLength(TALENT_ROOM)
  for (const { id } of people(state)) expect(state.insight.days[id]).toBe(INSIGHT_FULL_DAYS)
})

test('a talent can be hired like anyone else, and then waits no longer', () => {
  const state = search(start(), 4_000)
  const [talent] = people(state)
  if (!talent) throw new Error('Nobody was found')
  const { id, slot } = talent
  expect(getApplicants(state, slot).map((person) => person.id)).toContain(id)
  const hired = unwrap(slot === MANAGER_SLOT ? hireManager(state, id) : hireKeyPerson(state, slot, id))
  const { factory } = main(hired)
  expect(getKeyPersonIn(factory, slot)?.id).toBe(id)
  expect(getTalents(factory, slot).map((person) => person.id)).not.toContain(id)
  const loaded = migrateSave(JSON.parse(JSON.stringify(hired)))
  expect(loaded && main(loaded).factory.talents).toEqual(factory.talents)
})
