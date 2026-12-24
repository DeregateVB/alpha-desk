import { expect, test } from 'vitest'
import { REGION_ROOM_LOANS } from '../src/data/config'
import { buyLines, foundCompany, type ActionResult } from '../src/engine/actions'
import { getAccount } from '../src/engine/accounts'
import { getIndustry, getMainCompany } from '../src/engine/factory'
import { countAffordableLines, getLinesCost } from '../src/engine/linePrice'
import { createInitialState } from '../src/engine/state'
import type { FactorySite, FactoryState, GameState } from '../src/types/game'

function unwrap(result: ActionResult): GameState {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const site = (id: number, lines: number, regionId?: string): FactorySite => ({
  id,
  tierId: 'plant',
  regionId,
  status: 'open',
  permitTick: 0,
  lines,
  building: [],
  upgrades: [],
  team: { manager: null, keyPeople: {} },
})

/** The price of this many more lines for the first of these sites. */
const getCost = (count: number, first: FactorySite, ...others: FactorySite[]): number =>
  getLinesCost(createState(first, ...others).factory, first, count)

/** A company with these sites. */
function createState(...sites: FactorySite[]): { state: GameState; factory: FactoryState } {
  const state = unwrap(foundCompany(createInitialState(3), 'food', 'Test'))
  const main = getMainCompany(state)
  if (!main) throw new Error('No company')
  const factory = { ...main.factory, sites }
  return {
    factory,
    state: { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } },
  }
}

const { line, foundingLoan } = getIndustry(createState().factory)
/** Lines that a region has room for at the usual price. */
const room = Math.floor((REGION_ROOM_LOANS * foundingLoan) / line.cost)

test('the first lines in a region have the usual price, and later ones cost more and more', () => {
  expect(getCost(1, site(1, 0))).toBe(line.cost)
  expect(getCost(1, site(1, room - 1))).toBe(line.cost)
  expect(getCost(1, site(1, room * 2))).toBeGreaterThanOrEqual(line.cost * 2)
  expect(getCost(1, site(1, room * 4))).toBeGreaterThan(getCost(1, site(1, room * 2)))
})

test('buying many lines at once costs as much as one after the other', () => {
  let one = 0
  for (let lines = 0; lines < room * 2; lines++) one += getCost(1, site(1, lines))
  expect(getCost(room * 2, site(1, 0))).toBeCloseTo(one)
})

test('all plants of a region count, and another region starts at the usual price', () => {
  const full = site(1, room * 2)
  expect(getCost(1, site(2, 0), full)).toBeGreaterThan(line.cost)
  expect(getCost(1, site(2, 0, 'capital'), full)).toBe(line.cost)
})

test('lines cost what is shown, and the cash pays for as many as the button says', () => {
  const full = site(1, room * 2)
  const { state, factory } = createState(full)
  const getCash = (now: GameState) => getAccount(now, getMainCompany(now)?.id ?? '')?.cash ?? 0
  const count = countAffordableLines(factory, full, getCash(state), 5)
  expect(count).toBeGreaterThan(0)
  const after = unwrap(buyLines(state, 1, count))
  expect(getCash(state) - getCash(after)).toBeCloseTo(getLinesCost(factory, full, count))
  expect(countAffordableLines(factory, full, -1, 5)).toBe(0)
})
