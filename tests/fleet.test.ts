import { expect, test } from 'vitest'
import { DAYS_PER_YEAR, LOGISTICS_FIRM_FEE, TRUCK_PRICE } from '../src/data/config'
import { TRANSPORT_ID } from '../src/data/goods'
import { getAccount, setAccount } from '../src/engine/accounts'
import { foundLogisticsFirm, setFleetLimit } from '../src/engine/actions'
import { getCompanyEffects } from '../src/engine/companyEffects'
import { getMainCompany } from '../src/engine/factory'
import { getFleetOptions, getFreight, getOwnFreightAnnual, wearFleet } from '../src/engine/freight'
import { migrateSave } from '../src/engine/save'
import { getSubsidiaries, getSupplies } from '../src/engine/subsidiaries'
import type { FactoryState, GameState } from '../src/types/game'
import { createTestFactory, unwrap } from '../balance/setups'
import { runDays } from './helpers'

const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
const withFactory = (state: GameState, change: Partial<FactoryState>): GameState => {
  const { id, company, factory } = main(state)
  const changed = { ...company, workers: null, factory: { ...factory, ...change } }
  return { ...state, companies: { ...state.companies, [id]: changed } }
}
const cashOf = (state: GameState) => getAccount(state, main(state).id)?.cash ?? 0

/** A food company with $20M that may ship everything with own trucks. */
function start(lines: number, trucks = 0, seed = 5): GameState {
  const state = createTestFactory(seed, {
    industryId: 'food',
    lines,
    tierId: 'plant',
    managerId: 'manager-raul',
    budget: 0,
  })
  const account = getAccount(state, main(state).id)
  if (!account) throw new Error('No account')
  return withFactory(setAccount(state, { ...account, cash: 20_000_000 }), {
    fleet: { trucks, limit: 1 },
  })
}
const load = (saved: unknown): GameState => {
  const state = migrateSave(saved)
  if (!state) throw new Error('Unreadable save')
  return state
}
const freightOf = (state: GameState) => {
  const { company, factory } = main(state)
  return getFreight(company, factory, getCompanyEffects(company).capacity)
}

test('own trucks come before trucks of the day, and wear out once the owner wants fewer', () => {
  const { needed, spot, own } = freightOf(start(60, 20))
  expect(own).toBe(20)
  expect(spot).toBeCloseTo(needed - 20)
  const { company, factory: first } = main(start(60, 20))
  expect(wearFleet(company, first, 1)).toBe(first)
  let factory = { ...first, fleet: { trucks: 20, limit: 0 } }
  for (let day = 0; day < 5 * DAYS_PER_YEAR; day++) factory = wearFleet(company, factory, 1)
  expect(factory.fleet.trucks).toBeCloseTo(20 / Math.E)
  const last = { ...factory, fleet: { trucks: 1, limit: 0 } }
  expect(wearFleet(company, last, 1).fleet.trucks).toBe(0)
})

test('trucks pay off for a large company and not for a small one', () => {
  const best = (lines: number) => {
    const state = start(lines)
    return Math.max(...getFleetOptions(state, main(state).company, 1).map(({ value }) => value))
  }
  expect(best(4)).toBeLessThan(0)
  expect(best(100)).toBeGreaterThan(0)
})

test('the officer buys only what the owner allows and the company can pay', { tags: 'slow' }, () => {
  const none = unwrap(setFleetLimit(start(120), 0))
  expect(freightOf(runDays(none, 60)).own).toBe(0)
  // An officer may also sign a contract for everything first, so one game alone proves nothing.
  const games = [1, 2, 3].map((seed) => runDays(unwrap(setFleetLimit(start(120, 0, seed), 0.5)), 60))
  for (const game of games) {
    const { own, needed } = freightOf(game)
    expect(own).toBeLessThanOrEqual(needed * 0.55)
  }
  const some = games.find((game) => freightOf(game).own > 5)
  if (!some) throw new Error('Nobody bought a truck')
  expect(cashOf(some)).toBeLessThan(cashOf(runDays(none, 60)))
  const account = getAccount(some, main(some).id)
  if (!account) throw new Error('No account')
  const poor = setAccount(start(120), { ...account, cash: TRUCK_PRICE })
  expect(freightOf(runDays(poor, 1)).own).toBe(0)
  expect(setFleetLimit(none, 0.33).ok).toBe(false)
})

test('a logistics firm takes all trucks and ships for its owner', () => {
  expect(foundLogisticsFirm(start(60, 5)).ok).toBe(false)
  const before = start(120, 60)
  const state = unwrap(foundLogisticsFirm(before))
  expect(cashOf(state)).toBe(cashOf(before) - LOGISTICS_FIRM_FEE)
  expect(main(state).factory.fleet).toEqual({ trucks: 0, limit: 0 })
  const [firm] = getSubsidiaries(state)
  expect(firm?.company.lines[0]?.goodId).toBe(TRANSPORT_ID)
  // The CEO counts from the first day.
  expect(firm?.company.leader?.skill).toBe(firm?.company.management?.ceo.skill)
  expect(main(state).company.lines[0]?.suppliers[TRANSPORT_ID]).toBe(firm?.id)
  const withTrucks = withFactory(state, { fleet: { trucks: 60, limit: 1 } })
  expect(foundLogisticsFirm(withTrucks).ok).toBe(false)
  // What own trucks ship is not bought from the firm.
  if (!firm) throw new Error('No firm')
  const need = (s: GameState) => getSupplies(main(s).company, firm.company)[0]?.neededAnnual ?? 0
  expect(need(withTrucks)).toBeCloseTo(need(state) - getOwnFreightAnnual(main(withTrucks).company, 1), -2)
  expect(main(runDays(state, 5)).company.groupIncome).toBeDefined()
})

test('selling a new logistics firm at once brings no profit', () => {
  const state = unwrap(foundLogisticsFirm(start(120, 60)))
  const [firm] = getSubsidiaries(state)
  const { paidMultiple = Infinity } = firm?.company.management ?? {}
  const { revenueAnnual = 0, netMargin = 0 } = firm?.company ?? {}
  expect(paidMultiple * revenueAnnual * netMargin).toBeCloseTo(60 * TRUCK_PRICE + LOGISTICS_FIRM_FEE)
})

test('a save from before own trucks loads without any', () => {
  const saved = JSON.parse(JSON.stringify(start(60, 20)))
  expect(main(load(saved)).factory.fleet).toEqual({ trucks: 20, limit: 1 })
  for (const company of Object.values<{ factory?: { fleet?: unknown } }>(saved.companies)) {
    if (company.factory) company.factory.fleet = undefined
  }
  expect(main(load(saved)).factory.fleet).toEqual({ trucks: 0, limit: 0 })
})
