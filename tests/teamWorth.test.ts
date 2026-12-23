import { expect, test } from 'vitest'
import { createTestFactory } from '../balance/setups'
import { KEY_CANDIDATES, KEY_POSTS } from '../src/data/keyPeople'
import { dismissKeyPerson, hireKeyPerson } from '../src/engine/actions'
import { getMainCompany } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { getKeySalary, getSeats, MANAGER_SLOT } from '../src/engine/keyPeople'
import { getPersonWork, getYearlyWorth } from '../src/engine/teamWorth'
import type { GameState } from '../src/types/game'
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
    const person = KEY_CANDIDATES[id]?.at(-1)
    const hired = person && hireKeyPerson(state, id, person.id, 1)
    if (hired?.ok) state = hired.state
  }
  return runDays(state, 30)
}

test('what someone is worth is what the company loses without them', () => {
  const state = createCompany(40)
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
