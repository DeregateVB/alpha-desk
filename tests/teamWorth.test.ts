import { expect, test } from 'vitest'
import { createTestFactory, unwrap } from '../balance/setups'
import { KEY_GRADES, KEY_POSTS } from '../src/data/keyPeople'
import { TRAITS } from '../src/data/traits'
import { dismissKeyPerson } from '../src/engine/actions'
import { hireKeyPerson } from '../balance/grades'
import { getMainCompany } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { createInsight, knowEveryone } from '../src/engine/insight'
import { getKeySalary, changeKeyPerson, getSeats, MANAGER_SLOT } from '../src/engine/keyPeople'
import { getPersonWork, getYearlyWorth } from '../src/engine/teamWorth'
import type { GameState } from '../src/types/game'
import { createWorkers } from '../src/engine/workforce'
import { runDays } from './helpers'

function createCompany(lines: number): GameState {
  let state = createTestFactory(5, {
    industryId: 'car-parts', lines, tierId: 'hall', managerId: 'manager-ines', budget: 0,
  })
  const main = getMainCompany(state)
  const account = main && state.accounts[main.id]
  if (!main || !account) throw new Error('No company')
  state = { ...state, accounts: { ...state.accounts, [main.id]: { ...account, cash: 1e8 } } }
  for (const { id } of KEY_POSTS) {
    const person = KEY_GRADES[id]?.at(-1)
    const hired = person && hireKeyPerson(state, id, person.id, 1)
    if (hired?.ok) state = hired.state
  }
  return runDays(state, 30)
}

test('what someone is worth is what the company loses without them', () => {
  const state = knowEveryone(createCompany(40))
  const main = getMainCompany(state)
  if (!main) throw new Error('No company')
  const seats = getSeats(main.factory)
  expect(seats.length).toBeGreaterThan(3)
  for (const { slot, siteId, person } of seats) {
    const work = getPersonWork(state, slot, siteId ?? undefined)
    // Everyone changes something, even if it does not pay off yet.
    expect(work?.effects.some(({ isGood }) => isGood), slot).toBe(true)
    // Nobody can let a manager go, only replace them.
    if (slot === MANAGER_SLOT) continue
    const left = dismissKeyPerson(state, slot, siteId ?? undefined)
    if (!left.ok) throw new Error(left.error)
    const after = getMainCompany(left.state)
    if (!after) throw new Error('No company')
    const loss = getYearlyWorth(state, main.company) - getYearlyWorth(left.state, after.company)
    expect(work?.worthAnnual).toBeCloseTo(loss + getKeySalary(person), 4)
  }
  expect(getPersonWork(state, 'nobody')).toBeNull()
})

test('the player sees it on every job that somebody has', () => {
  for (const lines of [5, 40]) {
    const view = getFactoryView(createCompany(lines))
    if (!view) throw new Error('No view')
    const seats = [...view.plants.flatMap(({ seats }) => seats), ...view.companySeats]
    const people = seats.flatMap(({ person }) => (person ? [person] : []))
    expect(people.length).toBeGreaterThan(3)
    for (const { work, salaryAnnual } of people) {
      expect(Number.isFinite(work.worthAnnual)).toBe(true)
      expect(salaryAnnual).toBeGreaterThan(0)
    }
  }
})

test('it does not give away what is hidden about a person', () => {
  const secret = TRAITS.find(({ isSecret, roles, factoryModifiers }) =>
    isSecret && factoryModifiers && (!roles || roles.includes('floor')))
  const state = createCompany(40)
  const main = getMainCompany(state)
  if (!main || !secret) throw new Error('No company or secret')
  const show = (traits: string[]) => {
    const factory = changeKeyPerson(main.factory, 'floor', (person) => ({ ...person, traits }), 1)
    const changed = { ...state, insight: createInsight(1), companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
    return [changed, knowEveryone(changed)].map((s) => getPersonWork(s, 'floor', 1))
  }
  const [stranger, friend] = show([secret.id])
  expect(friend).not.toEqual(stranger)
  expect(stranger).toEqual(show([])[0])
})

test('a training officer counts by what the courses save, and only with a budget', () => {
  const getWorth = (id: string, budget: number) => {
    const factory = createTestFactory(3, { industryId: 'car-parts', lines: 30, budget, managerId: 'manager-greta', tierId: 'plant' })
    const main = getMainCompany(factory)
    if (!main) throw new Error('No company')
    const company = { ...main.company, workers: createWorkers(250) }
    const state = { ...factory, companies: { ...factory.companies, [main.id]: company } }
    return getPersonWork(unwrap(hireKeyPerson(state, 'training', id)), 'training')?.worthAnnual ?? 0
  }
  const [weak, best] = [getWorth('training-tom', 100_000), getWorth('training-asha', 100_000)]
  expect(best).toBeGreaterThan(weak + 200_000)
  expect(best).toBeLessThan(3_000_000)
  expect(getWorth('training-asha', 0)).toBeCloseTo(0)
})
