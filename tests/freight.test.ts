import { expect, test } from 'vitest'
import { SPOT_FREIGHT_PRICE, TICKS_PER_DAY } from '../src/data/config'
import { TRANSPORT_ID } from '../src/data/goods'
import { getResults } from '../src/engine/company'
import { getCompanyEffects } from '../src/engine/companyEffects'
import { getMainCompany } from '../src/engine/factory'
import { endFreightContracts, getFreight, getFreightOptions } from '../src/engine/freight'
import { migrateSave } from '../src/engine/save'
import type { FreightContract, GameState } from '../src/types/game'
import { createTestFactory } from '../balance/setups'
import { runDays } from './helpers'

const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
/** A food company with enough workers, whose manager does everything alone. */
function start(managerId = 'manager-raul', freight: FreightContract[] = []): GameState {
  const state = createTestFactory(5, { industryId: 'food', lines: 40, tierId: 'plant', managerId, budget: 0 })
  const { id, company, factory } = main(state)
  const changed = { ...company, workers: null, factory: { ...factory, freight } }
  return { ...state, companies: { ...state.companies, [id]: changed } }
}
const freightOf = (state: GameState) => {
  const { company, factory } = main(state)
  return getFreight(company, factory, getCompanyEffects(company).capacity)
}
const withTransport = (state: GameState, price: number): GameState => ({
  ...state,
  goods: { ...state.goods, [TRANSPORT_ID]: { price } },
})
const profitOf = (state: GameState) => getResults(state, main(state).company).profitAnnual

test('dearer transport costs money, but not for booked trucks', () => {
  const free = start()
  const trucks = Math.ceil(freightOf(free).needed)
  const booked = start('manager-raul', [{ trucks, rate: 1, endTick: 9_999 }])
  expect(freightOf(booked).spot).toBe(0)
  expect(profitOf(withTransport(free, 1.5))).toBeLessThan(profitOf(free))
  expect(profitOf(withTransport(booked, 1.5))).toBeCloseTo(profitOf(booked), 4)
  expect(profitOf(booked)).toBeGreaterThan(profitOf(free))
  // Trucks that nobody needs are paid too.
  const double = start('manager-raul', [{ trucks: trucks * 2, rate: 1, endTick: 9_999 }])
  expect(profitOf(double)).toBeLessThan(profitOf(booked))
})

test('without contracts all goods ship at the price of the day', () => {
  const state = start()
  const { normal, needed, spot } = freightOf(state)
  expect(spot).toBe(needed)
  const use = getCompanyEffects(main(state).company).inputUse[TRANSPORT_ID]
  expect(use).toBeCloseTo((needed / normal) * SPOT_FREIGHT_PRICE)
})

test('a skilled officer needs fewer trucks', () => {
  expect(freightOf(start('manager-viktor')).needed).toBeLessThan(freightOf(start('manager-omar')).needed)
})

test('short contracts are worth more while transport is dear, long ones while it is cheap', () => {
  const best = (price: number) => {
    const state = withTransport(start(), price)
    const [first] = getFreightOptions(state, main(state).company, 1).sort((a, b) => b.value - a.value)
    const [contract] = first?.choice.freight ?? []
    return ((contract?.endTick ?? 0) - state.tick) / TICKS_PER_DAY
  }
  expect(best(1.3)).toBeLessThan(best(0.9))
})

test('contracts end, and a manager books new ones', () => {
  const { factory } = main(start('manager-raul', [{ trucks: 3, rate: 1, endTick: 100 }]))
  expect(endFreightContracts(factory, 99)).toBe(factory)
  expect(endFreightContracts(factory, 100).freight).toEqual([])
  const later = runDays(start(), 60)
  expect(freightOf(later).booked).toBeGreaterThan(freightOf(later).needed * 0.5)
})

test('contracts survive a save, and an older save starts without them', () => {
  const state = runDays(start(), 30)
  const copy = JSON.parse(JSON.stringify(state))
  expect(migrateSave(copy)).toEqual(state)
  const old = copy.companies[main(state).id]
  delete old.factory.freight
  delete old.departments.logistics
  const loaded = migrateSave(copy)
  if (!loaded) throw new Error('No save')
  expect(main(loaded).factory.freight).toEqual([])
  expect(freightOf(runDays(loaded, 60)).booked).toBeGreaterThan(0)
})
