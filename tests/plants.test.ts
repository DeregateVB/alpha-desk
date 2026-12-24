import { expect, test } from 'vitest'
import { AWAY_SKILL } from '../src/data/config'
import { KEY_POSTS } from '../src/data/keyPeople'
import { learnKeySkill, moveKeyPerson, type ActionResult } from '../src/engine/actions'
import { hireKeyPerson, hireManager } from '../balance/grades'
import { getKeyCandidates } from '../src/engine/candidates'
import { getFactoryCosts, getMainCompany, getPlantLeadership } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { getHandledGrowth } from '../src/engine/growth'
import { changeKeyPerson, getFactoryModifiers, getKeyPersonIn, getStartingSalary, MANAGER_SLOT } from '../src/engine/keyPeople'
import { createTeam, getDutyHolder, getMainSite, getPlantLead } from '../src/engine/plants'
import { migrateSave } from '../src/engine/save'
import { getSkillTree } from '../src/engine/skillTree'
import { createTestFactory } from '../balance/setups'
import type { FactoryState, GameState, KeyPerson } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
const siteOf = (state: GameState, siteId: number) => {
  const site = main(state).factory.sites.find(({ id }) => id === siteId)
  if (!site) throw new Error('No site')
  return site
}
const withFactory = (state: GameState, change: (factory: FactoryState) => FactoryState): GameState => {
  const { id, company, factory } = main(state)
  return { ...state, companies: { ...state.companies, [id]: { ...company, factory: change(factory) } } }
}

/** One plant with a manager, and more without. All have the same lines. */
function start(plants = 2): GameState {
  const state = createTestFactory(5, {
    industryId: 'food', lines: 20, tierId: 'plant', managerId: 'manager-ines', budget: 0,
  })
  const { id } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error('No account')
  const rich = { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 1e8 } } }
  const { team } = siteOf(state, 1)
  return withFactory(rich, (factory) => ({
    ...factory,
    sites: Array.from({ length: plants }, (_, i) => ({
      ...siteOf(state, 1),
      id: i + 1,
      // What someone was born with is a matter of luck, and not what these tests are about.
      team: i > 0 ? createTeam() : { ...team, manager: team.manager && { ...team.manager, traits: [] } },
    })),
  }))
}

test('people from the main plant look after the others, and worse the more there are', () => {
  const two = start(2)
  const own = siteOf(two, 1).team.manager?.skill ?? NaN
  expect(getPlantLead(main(two).factory, siteOf(two, 1))).toMatchObject({ how: 'job', skill: own })
  expect(getPlantLead(main(two).factory, siteOf(two, 2))).toMatchObject({ how: 'away', skill: own * AWAY_SKILL })
  const four = start(4)
  expect(getPlantLead(main(four).factory, siteOf(four, 2))?.skill).toBeLessThan(own * AWAY_SKILL)
  // A key person can work at a plant that is led from far away.
  const helped = unwrap(hireKeyPerson(two, 'floor', 'floor-mei', 2))
  expect(getDutyHolder(main(helped).factory, siteOf(helped, 2), 'leadership')).toMatchObject({
    how: 'job',
    skill: siteOf(helped, 2).team.keyPeople.floor?.skill,
  })
  expect(getDutyHolder(main(helped).factory, siteOf(helped, 1), 'leadership')?.how).toBe('side')
})

test('a second manager helps the second plant alone, and costs a wage', () => {
  const alone = start()
  const [best] = getKeyCandidates(alone, MANAGER_SLOT, 2).slice(-1)
  if (!best) throw new Error('Nobody')
  const led = unwrap(hireManager(alone, best.id, 2))
  const at = (state: GameState, siteId: number) =>
    getPlantLeadership(main(state).factory, siteOf(state, siteId))
  expect(at(led, 2)).toBeGreaterThan(at(alone, 2))
  expect(at(led, 1)).toBe(at(alone, 1))
  expect(getHandledGrowth(main(led).company)).toBeGreaterThan(getHandledGrowth(main(alone).company))
  const wages = (state: GameState) => getFactoryCosts(main(state).factory).managers
  expect(wages(led)).toBe(wages(alone) + getStartingSalary(best, MANAGER_SLOT))
  expect(hireManager(led, best.id, 1).ok).toBe(false)
  expect(hireManager(led, best.id, 99).ok).toBe(false)
})

test('what a team learned counts for its own plant', () => {
  const [branch] = getSkillTree('floor').branches
  if (!branch) throw new Error('No branch')
  const hired = unwrap(hireKeyPerson(start(), 'floor', 'floor-mei', 2))
  const ready = withFactory(hired, (factory) =>
    changeKeyPerson(factory, 'floor', (person) => ({ ...person, level: 5, traits: [] }), 2),
  )
  expect(learnKeySkill(ready, 'floor', branch.id).ok).toBe(false)
  const { factory } = main(unwrap(learnKeySkill(ready, 'floor', branch.id, 2)))
  const full = main(unwrap(moveKeyPerson(ready, 'floor', 2, 1))).factory
  expect(getFactoryModifiers(factory).workMult).toBeGreaterThan(1)
  const single = { ...factory, sites: factory.sites.filter(({ id }) => id === 2) }
  expect(getFactoryModifiers(factory).workMult - 1).toBeCloseTo((getFactoryModifiers(single).workMult - 1) / 2)
  expect(getKeyPersonIn(full, 'floor', 1)?.level).toBe(5)
})

test('people can swap plants, and keep what they are', () => {
  const [other] = getKeyCandidates(start(), MANAGER_SLOT, 2)
  if (!other) throw new Error('Nobody')
  const state = unwrap(hireManager(start(3), other.id, 2))
  const swapped = unwrap(moveKeyPerson(state, MANAGER_SLOT, 1, 2))
  expect(siteOf(swapped, 2).team.manager).toEqual(siteOf(state, 1).team.manager)
  expect(siteOf(swapped, 1).team.manager).toEqual(siteOf(state, 2).team.manager)
  const moved = unwrap(moveKeyPerson(state, MANAGER_SLOT, 1, 3))
  expect(siteOf(moved, 1).team.manager).toBeNull()
  expect(moveKeyPerson(state, MANAGER_SLOT, 3, 1).ok).toBe(false)
  expect(moveKeyPerson(state, MANAGER_SLOT, 1, 1).ok).toBe(false)
  expect(moveKeyPerson(state, 'training', 1, 2).ok).toBe(false)
})

test('there is someone new for every plant, and nobody works twice', () => {
  let state = start(12)
  const slots = [MANAGER_SLOT, ...KEY_POSTS.filter(({ scope }) => scope === 'plant').map(({ id }) => id)]
  for (const { id: siteId } of main(state).factory.sites) {
    for (const slot of slots) {
      const best = getKeyCandidates(state, slot, siteId).at(-1)
      if (!best) throw new Error('Nobody')
      if (getKeyPersonIn(main(state).factory, slot, siteId)?.id === best.id) continue
      state = unwrap(
        slot === MANAGER_SLOT ? hireManager(state, best.id, siteId) : hireKeyPerson(state, slot, best.id, siteId),
      )
    }
  }
  const people = main(state).factory.sites.flatMap(({ team }) => [team.manager, ...Object.values(team.keyPeople)])
  expect(people).toHaveLength(36)
  expect(new Set(people.map((person) => person?.id)).size).toBe(36)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))).toEqual(state)
  const view = getFactoryView(runDays(state, 5))
  expect(view?.plants).toHaveLength(12)
  expect(view?.plants.filter(({ isMain }) => isMain)).toHaveLength(1)
})

test('in an older save the one team moves to the largest plant', () => {
  const state = unwrap(hireKeyPerson(unwrap(hireKeyPerson(start(), 'floor', 'floor-mei')), 'training', 'training-tom'))
  const copy = JSON.parse(JSON.stringify(state))
  const { factory } = copy.companies[main(state).id]
  const [small, large] = factory.sites
  small.lines = 3
  copy.saveVersion = 5
  factory.manager = small.team.manager
  factory.keyPeople.floor = small.team.keyPeople.floor
  delete small.team
  delete large.team
  const loaded = migrateSave(copy)
  if (!loaded) throw new Error('No save')
  expect(getMainSite(main(loaded).factory)?.id).toBe(2)
  // Nobody picked their plan, so their points wait for the player from now on.
  const byHand = (person: KeyPerson) => ({ ...person, skillPlan: [] })
  const { manager, keyPeople } = siteOf(state, 1).team
  expect(siteOf(loaded, 2).team).toEqual({
    manager: manager && byHand(manager),
    keyPeople: Object.fromEntries(Object.entries(keyPeople).map(([id, person]) => [id, byHand(person)])),
  })
  expect(siteOf(loaded, 1).team).toEqual(createTeam())
  expect(Object.keys(main(loaded).factory.keyPeople)).toEqual(['training'])
})
