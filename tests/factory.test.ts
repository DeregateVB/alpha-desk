import { expect, test } from 'vitest'
import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { GOODS_BY_ID } from '../src/data/goods'
import { INDUSTRIES } from '../src/data/industries'
import { MANAGER_CANDIDATES } from '../src/data/managers'
import { SITE_TIERS } from '../src/data/sites'
import {
  applyForPermit,
  buyLines,
  closeOwnCompany,
  foundCompany,
  hireManager,
  openSite,
  repayLoan,
  setDepartmentBudget,
  type ActionResult,
} from '../src/engine/actions'
import { getResults } from '../src/engine/company'
import { getBottleneck } from '../src/engine/companyEffects'
import { runDepartments } from '../src/engine/departments'
import { getFactoryView } from '../src/engine/factoryView'
import { getMainCompany } from '../src/engine/factory'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { countWorkers } from '../src/engine/workforce'
import type { GameState } from '../src/types/game'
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
const cashOf = (state: GameState) => state.accounts[main(state).id]?.cash ?? NaN
const found = (industryId = 'food', seed = 3) =>
  unwrap(foundCompany(createInitialState(seed), industryId, 'Brightline'))

/** A workshop with three lines, but without a manager. */
function build(state = found()): GameState {
  state = unwrap(applyForPermit(state, 'workshop'))
  state = runDays(state, 15)
  state = unwrap(openSite(state, 1))
  state = unwrap(buyLines(state, 1, 3))
  return runDays(state, 8)
}

test('every industry has a good, and its loan pays for a site and a line', () => {
  for (const { id, goodId, foundingLoan, line, netMargin } of INDUSTRIES) {
    expect(GOODS_BY_ID.has(goodId), id).toBe(true)
    const site = SITE_TIERS.find(({ area }) => area >= line.area)
    if (!site) throw new Error(id)
    expect(foundingLoan, id).toBeGreaterThan(site.permitFee + site.cost + line.cost)
    expect(netMargin, id).toBeGreaterThan(0)
    expect(netMargin, id).toBeLessThan(1)
  }
  const ids = [...INDUSTRIES, ...SITE_TIERS, ...MANAGER_CANDIDATES].map((entry) => entry.id)
  expect(new Set(ids).size).toBe(ids.length)
})

test('the company and the trading firm never share money', () => {
  const start = createInitialState(3)
  const founded = found()
  expect(founded.accounts.firm).toEqual(start.accounts.firm)
  expect(cashOf(founded)).toBe(main(founded).factory.loan)
  const later = runDays(unwrap(hireManager(build(founded), 'manager-omar')), 60)
  expect(later.accounts.firm.cash).toBe(start.accounts.firm.cash)
  expect(foundCompany(founded, 'cars', 'Second').ok).toBe(false)
})

test('a site needs a permit first, and the permit takes time', () => {
  const applied = unwrap(applyForPermit(found(), 'workshop'))
  expect(openSite(applied, 1).ok).toBe(false)
  expect(openSite(runDays(applied, 14), 1).ok).toBe(false)
  const permitted = runDays(applied, 15)
  expect(permitted.journal.some(({ kind }) => kind === 'permitGranted')).toBe(true)
  const open = unwrap(openSite(permitted, 1))
  expect(openSite(open, 1).ok).toBe(false)
  expect(buyLines(open, 1, 6)).toMatchObject({ ok: false, error: expect.stringContaining('5') })
  expect(buyLines(open, 1, 1.5).ok).toBe(false)
  // A car line does not fit into a workshop at all.
  expect(applyForPermit(found('cars'), 'workshop').ok).toBe(false)
})

test('nothing is sold until a manager hires workers', () => {
  const idle = runDays(build(), 30)
  expect(getResults(idle, main(idle).company).revenueAnnual).toBe(0)
  expect(getBottleneck(main(idle).company)).toBe('workers')

  const busy = runDays(unwrap(hireManager(build(), 'manager-greta')), 126)
  const { company } = main(busy)
  expect(countWorkers(company.workers ?? {})).toBeGreaterThan(5)
  expect(getResults(busy, company).profitAnnual).toBeGreaterThan(0)
})

test('the result of each day reaches the account of the company', () => {
  const before = runDays(unwrap(hireManager(build(), 'manager-greta')), 126)
  const after = runDays(before, 1)
  const oneDay = getResults(after, main(after).company).profitAnnual / 252
  // Hiring on that day would cost extra.
  expect(cashOf(after)).toBeLessThanOrEqual(cashOf(before) + oneDay + 1e-6)
  const later = runDays(before, 252)
  expect(cashOf(later)).toBeGreaterThan(cashOf(before))
})

test('losses that cash cannot cover add to the loan', () => {
  let state = build()
  const { id } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error(id)
  state = { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 0 } } }
  const later = runDays(state, 5)
  expect(cashOf(later)).toBe(0)
  expect(main(later).factory.loan).toBeGreaterThan(main(state).factory.loan)
})

test('a better manager earns more in a large factory, and less than a cheap one in a small one', () => {
  const profitWith = (managerId: string, lines: number) => {
    let sum = 0
    for (const seed of [1, 2, 3]) {
      let state = unwrap(hireManager(build(found('food', seed)), managerId))
      const { id, company, factory } = main(state)
      const size = lines / 3
      const grown = {
        ...company,
        revenueAnnual: company.revenueAnnual * size,
        demandAnnual: company.demandAnnual * size,
        factory: { ...factory, sites: factory.sites.map((site) => ({ ...site, lines })) },
      }
      state = { ...state, companies: { ...state.companies, [id]: grown } }
      // Only the managers' decisions matter here, so the rest of the game stands still.
      for (let day = 0; day < 200; day++) {
        state = { ...state, tick: state.tick + TICKS_PER_DAY }
        state = runDepartments(state, TICK_DT, getModifiers(state))
      }
      sum += getResults(state, main(state).company).profitAnnual
    }
    return sum
  }
  expect(profitWith('manager-viktor', 3)).toBeLessThan(profitWith('manager-omar', 3))
  expect(profitWith('manager-viktor', 90)).toBeGreaterThan(profitWith('manager-omar', 90))
})

test('the loan can be paid back, a budget set, and the company closed', () => {
  let state = unwrap(hireManager(build(), 'manager-omar'))
  const { loan } = main(state).factory
  state = unwrap(repayLoan(state, 50_000))
  expect(main(state).factory.loan).toBe(loan - 50_000)
  expect(repayLoan(state, 1e12).ok).toBe(false)
  state = unwrap(setDepartmentBudget(state, 'training', 25_000))
  expect(main(state).company.departments.training?.budgetAnnual).toBe(25_000)
  expect(setDepartmentBudget(found(), 'training', 1).ok).toBe(false)

  const { id } = main(state)
  state = unwrap(closeOwnCompany(state))
  expect(getMainCompany(state)).toBeNull()
  expect(state.accounts[id]).toBeUndefined()
  expect(foundCompany(state, 'cars', 'Again').ok).toBe(true)
})

test('a factory survives a save, without what no longer exists', () => {
  const state = unwrap(buyLines(unwrap(hireManager(build(), 'manager-omar')), 1, 1))
  const copy = JSON.parse(JSON.stringify(state))
  expect(migrateSave(copy)).toEqual(state)

  const { sites } = copy.companies[main(state).id].factory
  sites.push({ id: 2, tierId: 'moon-base', status: 'open', lines: 9 })
  copy.companies[main(state).id].factory.manager.id = 'manager-gone'
  const loaded = migrateSave(copy)
  if (!loaded) throw new Error('No save')
  expect(main(loaded).factory.sites).toHaveLength(1)
  expect(main(loaded).factory.manager?.id).toBe('manager-gone')
  expect(getFactoryView(runDays(loaded, 5))?.lineCount).toBe(3)
})
