import { expect, test } from 'vitest'
import { GOODS, GOODS_BY_ID } from '../src/data/goods'
import { EVENTS } from '../src/data/events'
import { INDUSTRIES } from '../src/data/industries'
import { SITE_TIERS } from '../src/data/sites'
import {
  applyForPermit,
  buyLines,
  foundCompany,
  buildSections,
  setSiteProduct,
  signContract,
  type ActionResult,
} from '../src/engine/actions'
import { hireManager } from '../balance/grades'
import { getBranches, getLinesShare, getMainCompany } from '../src/engine/factory'
import { getFactoryView } from '../src/engine/factoryView'
import { getResults } from '../src/engine/company'
import { getGoodPrice } from '../src/engine/goods'
import { getContractOffers } from '../src/engine/materials'
import { getProductDemand } from '../src/engine/growth'
import { getShortage } from '../src/engine/productMarkets'
import { addSales, createLine, findLine, getLineDemand, getLineSales, keepProducts } from '../src/engine/products'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { startEvent } from '../src/engine/events'
import type { GameState } from '../src/types/game'
import { finishSections, runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
const found = (productId?: string) =>
  unwrap(foundCompany(createInitialState(3), 'computers', 'Brightline', productId))
const withCash = (state: GameState, cash: number): GameState => {
  const { id } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error(id)
  return { ...state, accounts: { ...state.accounts, [id]: { ...account, cash } } }
}
const goodsOf = (state: GameState) => main(state).company.lines.map(({ goodId }) => goodId)

const [workshop] = SITE_TIERS
/** Days until a new line for a computer is finished. */
const daysFor = (goodId: string): number =>
  INDUSTRIES.flatMap(({ branches = [] }) => branches).find((branch) => branch.goodId === goodId)?.line.buildDays ?? 0

/** Built and paid for, without the wait. */
const openSite = (state: GameState, id: number): GameState =>
  finishSections(unwrap(buildSections(state, id, 1)))

/** An open workshop with two office lines and a manager. */
function build(): GameState {
  let state = withCash(found(), 50_000_000)
  state = runDays(unwrap(applyForPermit(state, 'workshop')), workshop.permitDays)
  state = unwrap(buyLines(openSite(state, 1), 1, 2))
  return runDays(unwrap(hireManager(state, 'manager-omar')), daysFor('office-pcs') + 1)
}

/** With a second workshop for gaming computers. */
function buildSecond(): GameState {
  const state = runDays(unwrap(applyForPermit(build(), 'workshop', undefined, 'gaming-pcs')), workshop.permitDays)
  return openSite(state, 2)
}

test('every product of an industry has a market of its own and fits on a site', () => {
  for (const industry of INDUSTRIES.filter(({ branches }) => branches)) {
    const branches = getBranches(industry)
    expect(new Set(branches.map(({ goodId }) => goodId)).size).toBe(branches.length)
    for (const { goodId, line, netMargin } of branches) {
      expect(GOODS_BY_ID.get(goodId)?.market, goodId).toBeDefined()
      const site = SITE_TIERS.find(({ area }) => area >= line.area)
      expect(industry.foundingLoan, goodId).toBeGreaterThan(
        (site?.permitFee ?? 0) + (site?.cost ?? Infinity) + line.cost,
      )
      expect(netMargin).toBeGreaterThan(0)
    }
  }
})

test('events bring as many buyers of each good as they take', () => {
  const net = new Map<string, number>()
  for (const { effects, timesPerYear } of EVENTS) {
    for (const [goodId, mult] of effects.flatMap((e) => Object.entries(e.goodBuyers ?? {}))) {
      expect(GOODS_BY_ID.get(goodId)?.market, goodId).toBeDefined()
      net.set(goodId, (net.get(goodId) ?? 0) + timesPerYear * Math.log(mult))
    }
  }
  for (const [goodId, push] of net) expect(push, goodId).toBeCloseTo(0)
})

test('the player picks the first product, and only one that the industry makes', () => {
  expect(goodsOf(found())).toEqual(['office-pcs'])
  expect(goodsOf(found('servers'))).toEqual(['servers'])
  expect(foundCompany(createInitialState(3), 'computers', 'B', 'cars').ok).toBe(false)
  expect(applyForPermit(found(), 'workshop', undefined, 'cars').ok).toBe(false)
})

test('a site for another product adds it with its first line', () => {
  const second = buildSecond()
  expect(goodsOf(second)).toEqual(['office-pcs'])
  const before = main(second).company
  const later = runDays(unwrap(buyLines(second, 2, 2)), daysFor('gaming-pcs'))
  const { company } = main(later)
  expect(goodsOf(later)).toEqual(['office-pcs', 'gaming-pcs'])
  expect(company.lines.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1)
  expect(company.revenueAnnual).toBeGreaterThan(before.revenueAnnual)
  // The mix has a better margin than office computers alone.
  expect(company.netMargin).toBeGreaterThan(before.netMargin)
  expect(company.netMargin).toBeLessThan(0.25)
  expect(getFactoryView(later)?.branches.filter(({ own }) => own)).toHaveLength(2)
})

test('lines cannot help out with another product', () => {
  const state = runDays(unwrap(buyLines(buildSecond(), 2, 2)), daysFor('gaming-pcs'))
  const { company, factory } = main(state)
  const idle = { ...factory, sites: factory.sites.map((site) => (site.id === 2 ? { ...site, lines: 0 } : site)) }
  const gaming = findLine(company, 'gaming-pcs')
  const office = findLine(company, 'office-pcs')
  if (!gaming || !office) throw new Error('Missing product')
  expect(getLinesShare(company, idle, gaming)).toBe(0)
  expect(getLinesShare(company, idle, office)).toBe(getLinesShare(company, factory, office))
})

test('a site can change its product, and a product that nobody makes is given up', () => {
  expect(setSiteProduct(found(), 1, 'gaming-pcs').ok).toBe(false)
  const empty = unwrap(applyForPermit(found(), 'workshop'))
  const switched = unwrap(setSiteProduct(empty, 1, 'gaming-pcs'))
  expect(goodsOf(switched)).toEqual(['gaming-pcs'])
  expect(main(switched).company.netMargin).toBeCloseTo(0.25)
  expect(switched.accounts).toEqual(empty.accounts)

  const built = build()
  const retooled = unwrap(setSiteProduct(built, 1, 'laptops'))
  expect(main(retooled).factory.sites[0]).toMatchObject({ lines: 0, building: [expect.any(Number), expect.any(Number)] })
  const { id } = main(built)
  expect(retooled.accounts[id]?.cash).toBeLessThan(built.accounts[id]?.cash ?? 0)
  expect(goodsOf(retooled)).toEqual(['laptops'])
  expect(main(runDays(retooled, daysFor('laptops'))).factory.sites[0]?.lines).toBe(2)
  // Another site still makes it, so nothing is given up.
  const both = unwrap(setSiteProduct(buildSecond(), 2, 'laptops'))
  expect(goodsOf(both)).toEqual(['office-pcs'])
})

test('sales and customers of all products always add up', () => {
  const { company } = main(found())
  const line = createLine(company, 'servers', 0.26, 1)
  const more = addSales(company, line, 500_000, 900_000)
  expect(more.revenueAnnual).toBeCloseTo(company.revenueAnnual + 500_000)
  expect(more.demandAnnual).toBeCloseTo(company.demandAnnual + 900_000)
  const servers = findLine(more, 'servers')
  if (!servers) throw new Error('Missing product')
  expect(getLineSales(more, servers)).toBeCloseTo(500_000)
  expect(getLineDemand(more, servers)).toBeCloseTo(900_000)
  const back = keepProducts(more, (goodId) => goodId !== 'servers')
  expect(back.revenueAnnual).toBeCloseTo(company.revenueAnnual)
  expect(back.demandAnnual).toBeCloseTo(company.demandAnnual)
  expect(back.netMargin).toBeCloseTo(company.netMargin)
})

test('more buyers raise the price and the orders of one product only', () => {
  const calm = runDays(createInitialState(3), 2)
  const hit = startEvent(calm, 'game-hit', { reach: 'sector', sector: 'Technology' })
  const rich = runDays(hit, 30)
  const poor = runDays(calm, 30)
  expect(getShortage(rich.goods, 'gaming-pcs')).toBeGreaterThan(0.1)
  expect(getShortage(rich.goods, 'servers')).toBeCloseTo(getShortage(poor.goods, 'servers'), 1)
  expect(rich.goods['gaming-pcs']?.price).toBeGreaterThan((poor.goods['gaming-pcs']?.price ?? 0) * 1.01)
  const read = (state: GameState) => {
    const company = state.companies.frag
    if (!company) throw new Error('frag')
    return (getProductDemand(state)(company, 'frag')[0] ?? 0) / company.demandAnnual
  }
  expect(read(rich)).toBeGreaterThan(read(poor))
})

test('a shortage ends by itself', { tags: 'slow', timeout: 60_000 }, () => {
  // Events and makers that close can keep one going for a while, so one game says little.
  const seeds = [1, 2, 3, 4, 5, 6]
  const measure = (days: number) =>
    seeds.map((seed) => {
      const start = runDays(createInitialState(seed), 1)
      const good = start.goods.servers
      if (!good?.buyers) throw new Error('servers')
      const buyers = { ...good.buyers, annual: good.buyers.annual * 1.5 }
      const short = { ...start, goods: { ...start.goods, servers: { ...good, buyers } } }
      return getShortage(runDays(short, days).goods, 'servers')
    })
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length
  const soon = measure(1)
  expect(Math.min(...soon)).toBeGreaterThan(0.3)
  expect(average(measure(252))).toBeLessThan(average(soon))
})

test('products survive a save, and a site with an unknown one still loads', () => {
  const state = runDays(unwrap(buyLines(buildSecond(), 2, 2)), daysFor('gaming-pcs'))
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  if (!loaded) throw new Error('Did not load')
  expect(main(loaded).company).toEqual(main(state).company)
  expect(main(loaded).factory.sites).toEqual(main(state).factory.sites)
  for (const { id } of GOODS) expect(loaded.goods[id]).toEqual(state.goods[id])
  const broken = JSON.parse(JSON.stringify(state).replaceAll('"productId":"gaming-pcs"', '"productId":"gone"'))
  const repaired = migrateSave(broken)
  expect(repaired && getFactoryView(repaired)?.sites).toHaveLength(2)
})

/** The same with all the workers it needs. */
function staffed(state: GameState): GameState {
  const { id, company } = main(state)
  return { ...state, companies: { ...state.companies, [id]: { ...company, workers: null } } }
}

test('a shortage of computers reaches the makers of their parts, and parts never stop a line', () => {
  const start = createInitialState(3)
  const withBuyers = (mult: number): GameState => {
    const state = runDays(start, 1)
    const good = state.goods['gaming-pcs']
    if (!good?.buyers) throw new Error('No buyers')
    const buyers = { ...good.buyers, annual: good.buyers.annual * mult }
    return runDays({ ...state, goods: { ...state.goods, 'gaming-pcs': { ...good, buyers } } }, 30)
  }
  const usual = withBuyers(1)
  const wanted = withBuyers(1.8)
  expect(getShortage(wanted.goods, 'graphics')).toBeGreaterThan(getShortage(usual.goods, 'graphics'))
  expect(getGoodPrice(wanted, 'graphics')).toBeGreaterThan(getGoodPrice(usual, 'graphics'))
  // Screens hardly go into them.
  const rise = (id: string) => getGoodPrice(wanted, id) / getGoodPrice(usual, id)
  expect(rise('graphics')).toBeGreaterThan(rise('screens'))

  const state = staffed(build())
  const { company } = main(state)
  const scarce = { ...state.goods, memory: { ...state.goods.memory, price: 2 } }
  const now = getResults(state, company)
  const later = getResults({ goods: scarce }, company)
  expect(later.costsAnnual).toBeGreaterThan(now.costsAnnual)
  expect(later.revenueAnnual).toBe(now.revenueAnnual)
})

test('a contract can fix the price of a part', () => {
  const state = staffed(build())
  const [offer] = getContractOffers(state, main(state).company, 'memory')
  if (!offer) throw new Error('No offer')
  const signed = unwrap(signContract(state, 'memory', offer.supplierId))
  expect(main(signed).company.contracts).toHaveLength(1)
  expect(getContractOffers(state, main(state).company, 'office-pcs')).toEqual([])
})

test('makers that an update adds know as much as the others in the save', () => {
  const state = createInitialState(3)
  const { rcll: _new, ...others } = state.companies
  const companies = Object.fromEntries(
    Object.entries(others).map(([id, company]) => [
      id,
      { ...company, lines: company.lines.map((line) => ({ ...line, quality: 6, technology: 6 })) },
    ]),
  )
  const loaded = migrateSave(JSON.parse(JSON.stringify({ ...state, companies })))
  expect(loaded?.companies.rcll?.lines[0]?.technology).toBe(6)
})
