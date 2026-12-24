import { expect, test } from 'vitest'
import { CONTRACT_DAYS } from '../src/data/config'
import { GOODS_BY_ID } from '../src/data/goods'
import { MINES } from '../src/data/mines'
import { getAccount, setAccount } from '../src/engine/accounts'
import {
  applyForMine,
  foundCompany,
  openMine,
  setContractLimit,
  sellSubsidiary,
  signContract,
  type ActionResult,
} from '../src/engine/actions'
import { getResults } from '../src/engine/company'
import { getMainCompany } from '../src/engine/factory'
import { getNeed } from '../src/engine/goods'
import { getContractOffers, getMineCost, getNeededAnnual, getYearsLeft } from '../src/engine/materials'
import { getMaterialsView } from '../src/engine/materialsView'
import { getControl } from '../src/engine/ownership'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import { createTeam } from '../src/engine/plants'
import type { CompanyState, GameState } from '../src/types/game'
import { runDays } from './helpers'

function unwrap(result: ActionResult): GameState {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const getMain = (state: GameState) => {
  const main = getMainCompany(state)
  if (!main) throw new Error('No main company')
  return main
}
const change = (state: GameState, id: string, part: Partial<CompanyState>): GameState => {
  const company = state.companies[id]
  if (!company) throw new Error(`No ${id}`)
  return { ...state, companies: { ...state.companies, [id]: { ...company, ...part } } }
}
const cashOf = (state: GameState) => getAccount(state, getMain(state).id)?.cash ?? 0
const withPrice = (state: GameState, goodId: string, price: number): GameState => ({
  ...state,
  goods: { ...state.goods, [goodId]: { ...state.goods[goodId], price } },
})

/** A car maker that always has enough of everything. */
function start(cash = 1e9): GameState {
  const state = unwrap(foundCompany(createInitialState(7), 'cars', 'Peak'))
  const { id, company } = getMain(state)
  const site = { id: 1, tierId: 'plant', status: 'open' as const, permitTick: 0, lines: 10, usedTo: 10, building: [], upgrades: [], team: createTeam() }
  const account = getAccount(state, id)
  if (!account) throw new Error('No account')
  return setAccount(
    change(state, id, {
      contractLimit: null,
      revenueAnnual: 1e8,
      demandAnnual: 1e8,
      workers: null,
      factory: { ...company.factory!, sites: [site] },
    }),
    { ...account, cash },
  )
}
function openAt(state: GameState, typeId: string): { state: GameState; id: string } {
  const type = MINES.find((mine) => mine.id === typeId)
  const waiting = runDays(unwrap(applyForMine(state, typeId)), (type?.permitDays ?? 0) + 1)
  const opened = unwrap(openMine(waiting, 1))
  const id = Object.keys(opened.companies).find((key) => !(key in waiting.companies))
  if (!id) throw new Error('No mine')
  return { state: opened, id }
}

test('every mine digs for something raw that companies need', () => {
  for (const mine of MINES) {
    expect(GOODS_BY_ID.get(mine.goodId)?.raw).toBe(true)
    expect(mine.netMargin).toBeGreaterThan(0)
    // It has to pay for itself before it is empty.
    expect(mine.cost).toBeLessThan(mine.revenueAnnual * mine.netMargin * (mine.years ?? 30))
  }
})

test('raw materials count along the whole chain, and parts only directly', () => {
  expect(getNeed('cars', 'car-parts')).toBeCloseTo(0.5)
  expect(getNeed('cars', 'ore')).toBeGreaterThan(0.05)
  expect(getNeed('cars', 'ore')).toBeLessThan(0.15)
  expect(getNeed('cars', 'metals')).toBe(0)
  expect(getNeed('food', 'crops')).toBeCloseTo(0.35, 1)
})

test('a contract keeps the price, costs a little, and ends', { tags: 'slow' }, () => {
  const state = withPrice(start(), 'ore', 1)
  const { company } = getMain(state)
  const offers = getContractOffers(state, company, 'ore')
  expect(offers.length).toBeGreaterThan(1)
  const [offer] = offers
  if (!offer) throw new Error('No offer')
  expect(offer.price).toBeGreaterThan(1)
  // Safe suppliers want more.
  expect(offers.at(-1)?.price).toBeGreaterThan(offer.price)
  expect(offer.volumeAnnual).toBeCloseTo(getNeededAnnual(company, 'ore'))

  const signed = unwrap(signContract(state, 'ore', offer.supplierId))
  expect(signContract(signed, 'ore', offer.supplierId).ok).toBe(false)
  const profitAt = (price: number) => {
    const now = withPrice(runDays(signed, 1), 'ore', price)
    const later = getMain(runDays(now, 1))
    return (later.company.groupIncome?.contracts ?? 0) + (later.company.groupIncome?.swing ?? 0)
  }
  expect(profitAt(1.5)).toBeGreaterThan(0)
  expect(profitAt(0.7)).toBeLessThan(0)
  const { profitAnnual } = getResults(signed, getMain(runDays(signed, 1)).company)
  expect(Number.isFinite(profitAnnual)).toBe(true)

  const over = runDays(change(signed, offer.supplierId, { lossDays: 0 }), CONTRACT_DAYS + 1)
  expect(getMain(over).company.contracts).toBeUndefined()
  // It is also over when the supplier is gone.
  const failed = runDays(closeCompany(signed, offer.supplierId), 1)
  expect(getMain(failed).company.contracts).toBeUndefined()
  expect(getMain(failed).company.groupIncome).toBeUndefined()
})

test('contracts get signed by themselves while a material is cheap', { tags: 'slow' }, () => {
  const id = 'ore'
  const signs = (state: GameState) =>
    runDays(state, 1).companies[getMain(state).id]?.contracts?.some(({ goodId }) => goodId === id) ?? false
  const ruled = unwrap(setContractLimit(start(), 100))
  expect(signs(withPrice(ruled, id, 0.6))).toBe(true)
  expect(signs(withPrice(ruled, id, 1.6))).toBe(false)
  expect(signs(withPrice(unwrap(setContractLimit(ruled, 200)), id, 1.6))).toBe(true)
  // Not while an own mine is planned. Once it is there, it takes over when a contract ends.
  const planned = unwrap(applyForMine(withPrice(ruled, id, 0.6), MINES.find(({ goodId }) => goodId === id)!.id))
  expect(signs(planned)).toBe(false)
  const off = unwrap(setContractLimit(ruled, null))
  expect(signs(withPrice(off, id, 0.6))).toBe(false)
  expect(setContractLimit(ruled, 1).ok).toBe(false)

  const running = runDays(withPrice(ruled, id, 0.6), 1)
  const opened = runDays(unwrap(applyForMine(running, 'ore-mine')), MINES.find((mine) => mine.id === 'ore-mine')!.permitDays + 1)
  const owner = unwrap(openMine(opened, getMain(opened).company.claims![0]!.id))
  expect(getMain(owner).company.lines[0]?.suppliers.ore).toBeUndefined()
  expect(getMain(runDays(owner, CONTRACT_DAYS)).company.lines[0]?.suppliers.ore).toBeDefined()

  const saved = migrateSave(JSON.parse(JSON.stringify(off)))!
  expect(getMain(saved).company.contractLimit).toBeNull()
})

test('a mine needs a permit first, and then supplies its owner as a subsidiary', () => {
  const before = start()
  expect(openMine(before, 1).ok).toBe(false)
  expect(applyForMine(start(10), 'ore-mine').ok).toBe(false)
  const waiting = unwrap(applyForMine(before, 'ore-mine'))
  expect(openMine(waiting, 1).ok).toBe(false)
  expect(applyForMine(waiting, 'ore-mine').ok).toBe(false)
  expect(getMaterialsView(waiting)?.types.find(({ type }) => type.id === 'ore-mine')?.status).toBe('waiting')

  const { state, id } = openAt(before, 'ore-mine')
  expect(state.accounts.firm.cash).toBeCloseTo(before.accounts.firm.cash)
  expect(getControl(state.companies, id)).toBe('subsidiary')
  expect(getMain(state).company.claims).toBeUndefined()
  expect(getMain(state).company.lines[0]?.suppliers.ore).toBe(id)
  expect(getMain(runDays(state, 2)).company.groupIncome?.profit).toBeGreaterThan(0)
  const ore = MINES.find((mine) => mine.id === 'ore-mine')
  expect(ore && getMineCost(state, ore)).toBeGreaterThan(ore?.cost ?? 0)
  // Building one to sell it again costs money.
  expect(cashOf(unwrap(sellSubsidiary(state, id))) - cashOf(state)).toBeLessThan(ore?.cost ?? 0)
})

test('an own mine earns more when its material is expensive', () => {
  const { state } = openAt(start(), 'oil-field')
  const incomeAt = (price: number) => {
    const { groupIncome } = getMain(runDays(withPrice(state, 'oil', price), 1)).company
    return (groupIncome?.profit ?? 0) + (groupIncome?.swing ?? 0)
  }
  expect(incomeAt(1.4)).toBeGreaterThan(incomeAt(1) * 1.5)
  expect(incomeAt(0.6)).toBeLessThan(0)
})

test('a mine gets empty, is worth less towards the end, and closes', () => {
  const { state, id } = openAt(start(), 'ore-mine')
  const mine = state.companies[id]
  expect(mine && getYearsLeft(mine)).toBeCloseTo(12)
  const later = runDays(state, 50)
  expect(later.companies[id]?.mine?.left).toBeLessThan(mine?.mine?.left ?? 0)

  const almost = change(state, id, { mine: { typeId: 'ore-mine', left: 100_000 } })
  const gain = (s: GameState) => cashOf(unwrap(sellSubsidiary(s, id))) - cashOf(s)
  expect(gain(almost)).toBeLessThan(gain(state) * 0.1)
  const gone = runDays(almost, 5)
  expect(gone.companies[id]).toBeUndefined()
  expect(gone.journal.some(({ kind, label }) => kind === 'subsidiaryClosed' && label.endsWith('is empty'))).toBe(true)
  expect(getMain(gone).company.lines[0]?.suppliers).toEqual({})

  const farm = openAt(start(), 'farm')
  expect(getYearsLeft(farm.state.companies[farm.id]!)).toBeNull()
})

test('mines, permits and contracts survive a save, and unknown ones do no harm', () => {
  const opened = openAt(start(), 'farm').state
  let state = unwrap(applyForMine(opened, 'ore-mine'))
  const [offer] = getContractOffers(state, getMain(state).company, 'ore')
  state = runDays(unwrap(signContract(state, 'ore', offer?.supplierId ?? '')), 2)
  const reload = (value: unknown) => migrateSave(JSON.parse(JSON.stringify(value)))
  expect(reload(state)).toEqual(state)

  const { id } = getMain(state)
  const broken = change(state, id, {
    claims: [{ id: 1, typeId: 'moon', permitTick: 0 }, 5] as CompanyState['claims'],
    contracts: ['x'] as unknown as CompanyState['contracts'],
  })
  const loaded = reload(broken)
  expect(loaded && getMain(loaded).company.claims).toEqual([])
  expect(loaded && runDays(loaded, 2).tick).toBeGreaterThan(state.tick)
})
