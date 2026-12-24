import { afterEach, expect, test } from 'vitest'
import { createTestFactory, unwrap } from '../balance/setups'
import { BIG_ORDER_LATE_COST, HAPPENING_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { dismissKeyPerson } from '../src/engine/actions'
import { hireKeyPerson } from '../balance/grades'
import { getOrderProfit, getPlantDay, getShiftShare, runBigOrders } from '../src/engine/bigOrders'
import { getCleanersNeeded, getMoodReasons } from '../src/engine/conditions'
import { getMainCompany } from '../src/engine/factory'
import { getHappening } from '../src/engine/happenings'
import { migrateSave } from '../src/engine/save'
import { setSwitchedOff } from '../src/engine/switches'
import { getModifiers } from '../src/engine/modifiers'
import type { BigOrder, FactoryState, GameState } from '../src/types/game'

afterEach(() => setSwitchedOff())

const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}

const change = (state: GameState, by: Partial<FactoryState>, revenue = 1): GameState => {
  const { id, company, factory } = main(state)
  const next = { ...company, revenueAnnual: company.revenueAnnual * revenue, factory: { ...factory, ...by } }
  return { ...state, companies: { ...state.companies, [id]: next } }
}

const start = (managerId = 'manager-viktor'): GameState =>
  unwrap(
    hireKeyPerson(
      createTestFactory(3, { industryId: 'car-parts', lines: 20, tierId: 'plant', managerId, budget: 0 }),
      'floor',
      'floor-mei',
    ),
  )

/** Only the orders move on, so nothing else can explain a result. */
function runOrderDays(state: GameState, days: number): GameState {
  for (let day = 0; day < days; day++) {
    state = runBigOrders({ ...state, tick: state.tick + TICKS_PER_DAY }, 0.05, getModifiers(state))
  }
  return state
}

const ORDER: BigOrder = {
  siteId: 1,
  customer: 'Someone',
  managerName: 'Viktor Hale',
  amount: 0,
  made: 0,
  byShift: 0,
  profitShare: 0.1,
  dueTick: 40 * TICKS_PER_DAY,
  hasShift: false,
  shiftLeader: null,
}

/** An order for as many days of the free lines. */
function withOrder(state: GameState, days: number): GameState {
  const { company, factory } = main(state)
  const [site] = factory.sites
  if (!site) throw new Error('No site')
  const { spare } = getPlantDay(company, factory, site)
  const order = { ...ORDER, amount: spare * days, dueTick: state.tick + ORDER.dueTick }
  return change(state, { bigOrders: { rngState: 1, running: [order], done: [] } })
}

test('a manager finds orders, and a better one more of them', () => {
  const count = (managerId: string) => {
    let found = 0
    let state = start(managerId)
    for (let day = 0; day < 1500; day++) {
      state = runOrderDays(state, 1)
      found += main(state).factory.bigOrders.done.filter(({ tick }) => tick === state.tick).length
    }
    return found
  }
  const [weak, best] = [count('manager-tilda'), count('manager-viktor')]
  expect(weak).toBeGreaterThan(0)
  expect(best).toBeGreaterThan(weak)
})

test('nobody finds orders for a plant without its own manager', () => {
  const { factory } = main(start())
  const sites = factory.sites.map((site) => ({ ...site, team: { ...site.team, manager: null } }))
  const after = main(runOrderDays(change(start(), { sites }), 1000)).factory.bigOrders
  expect([...after.running, ...after.done]).toEqual([])
})

test('an order that fits is made by free lines and paid once', () => {
  const state = withOrder(start(), 20)
  const { id } = main(state)
  const after = runOrderDays(state, 21)
  const [result] = main(after).factory.bigOrders.done
  expect(result).toMatchObject({ isInTime: true, customer: 'Someone' })
  expect(result?.profit).toBeGreaterThan(0)
  expect((after.accounts[id]?.cash ?? 0) - (state.accounts[id]?.cash ?? 0)).toBeCloseTo(result?.profit ?? 0, 4)
})

test('an extra shift saves an order that would be late, and nobody else can run one', () => {
  const state = withOrder(start(), 48)
  const [saved] = main(runOrderDays(state, 40)).factory.bigOrders.done
  expect(saved).toMatchObject({ isInTime: true, parts: [{ kind: 'extraShift', effect: 'found' }] })
  const alone = unwrap(dismissKeyPerson(state, 'floor', 1))
  const [late] = main(runOrderDays(alone, 40)).factory.bigOrders.done
  expect(late).toMatchObject({ isInTime: false, parts: [] })
  expect(late?.profit).toBeLessThan(saved?.profit ?? 0)
})

test('an extra shift costs mood and makes dirt', () => {
  const calm = withOrder(start(), 48)
  const { running } = main(calm).factory.bigOrders
  const busy = change(calm, { bigOrders: { rngState: 1, running: running.map((order) => ({ ...order, hasShift: true })), done: [] } })
  const moodOf = (state: GameState) =>
    getMoodReasons(main(state).company, main(state).factory).reduce((sum, reason) => sum + reason.change, 0)
  expect(getShiftShare(main(busy).factory)).toBe(1)
  expect(moodOf(busy)).toBeLessThan(moodOf(calm))
  expect(getCleanersNeeded(main(busy).factory)).toBeGreaterThan(getCleanersNeeded(main(calm).factory))
})

test('what is not ready in time costs money, and never leaves the cash below zero', () => {
  expect(getOrderProfit({ amount: 100, profitShare: 0.1 }, 0, 0)).toBeCloseTo(-100 * BIG_ORDER_LATE_COST)
  const state = withOrder(start(), 2000)
  const { id, factory } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error('No account')
  const after = runOrderDays({ ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 0 } } }, 40)
  expect(after.accounts[id]?.cash).toBe(0)
  expect(main(after).factory.loan).toBeGreaterThan(factory.loan)
})

test('lines that nobody needs do not make the orders larger', () => {
  const usualOf = (state: GameState) => {
    const { company, factory } = main(state)
    const [site] = factory.sites
    return site ? getPlantDay(company, factory, site).usual : 0
  }
  const state = start()
  const { factory } = main(state)
  const more = change(state, { sites: factory.sites.map((site) => ({ ...site, lines: site.lines * 3 })) })
  expect(usualOf(more)).toBeCloseTo(usualOf(state), 4)
})

test('the player hears how it went, and orders survive a save', () => {
  const after = runOrderDays(withOrder(start(), 48), 40)
  const doneTick = main(after).factory.bigOrders.done[0]?.tick ?? 0
  const later = { ...after, tick: doneTick + HAPPENING_DAYS * TICKS_PER_DAY }
  expect(getHappening(later, 'company')?.text).toContain('Viktor Hale')
  const running = withOrder(start(), 48)
  for (const state of [after, running]) {
    const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
    expect(loaded && main(loaded).factory.bigOrders).toEqual(main(state).factory.bigOrders)
  }
})

test('without the feature, orders wait', () => {
  setSwitchedOff(['feature:bigOrders'])
  const { factory } = main(withOrder(start(), 48))
  expect(getShiftShare(factory)).toBe(0)
})
