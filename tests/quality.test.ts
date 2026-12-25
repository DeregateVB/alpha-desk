import { expect, test } from 'vitest'
import { GOODS } from '../src/data/goods'
import { INDUSTRIES } from '../src/data/industries'
import { KEY_GRADES } from '../src/data/keyPeople'
import { MANAGER_GRADES } from '../src/data/managers'
import { foundCompany, setDepartmentEffort } from '../src/engine/actions'
import { asPerson, hireManager } from '../balance/grades'
import { createCompany, getResults } from '../src/engine/company'
import { getCompanyPage } from '../src/engine/companyPage'
import { createFactory, getMainCompany } from '../src/engine/factory'
import { getDemand } from '../src/engine/growth'
import { getMarket } from '../src/engine/listings'
import { getBestLevel, getNeededLevel, getUsualLevel } from '../src/engine/quality'
import { getPressures } from '../src/engine/qualityMarket'
import { getEntryLevel, getExtraResearch, getResearchCost } from '../src/engine/research'
import { migrateSave } from '../src/engine/save'
import { getPaths, getSkillTree } from '../src/engine/skillTree'
import { createInitialState } from '../src/engine/state'
import { createTeam } from '../src/engine/plants'
import type { CompanyState, GameState, GoodsState, SkillBranch } from '../src/types/game'
import { runDays } from './helpers'

const reload = (state: unknown) => migrateSave(JSON.parse(JSON.stringify(state)))

const makeCompany = (level: number, revenueAnnual = 400_000_000): CompanyState => {
  const plain = createCompany('Test', { productId: 'cars', revenueAnnual, netMargin: 0.1 })
  return { ...plain, lines: plain.lines.map((l) => ({ ...l, quality: level, technology: level })) }
}
const withUsual = (usual: number): GoodsState => ({
  cars: { price: 1, quality: { usual, margin: 0.1, record: 20, pressure: [] } },
})
const getCost = (goods: GoodsState, company: CompanyState, skill = 50): number => {
  const [line] = company.lines
  if (!line) throw new Error('No line')
  // In years of usual profit, so that companies of any size compare.
  return getResearchCost(goods, company, line, skill) / (company.revenueAnnual * company.netMargin)
}

test('each level is harder than the last, and good officers get there for less', () => {
  const costs = [1, 5, 20, 39].map((level) => getCost(withUsual(1), makeCompany(level)))
  expect(costs).toEqual(costs.toSorted((a, b) => a - b))
  const company = makeCompany(5)
  expect(getCost(withUsual(1), company, 99)).toBeLessThan(getCost(withUsual(1), company, 1) / 2)
})

test('small companies and those who are behind learn faster, but not by much', () => {
  const large = getCost(withUsual(1), makeCompany(5, 40_000_000_000))
  const small = getCost(withUsual(1), makeCompany(5, 4_000_000))
  expect(large).toBeGreaterThan(small)
  expect(large).toBeLessThan(small * 2)
  expect(getCost(withUsual(10), makeCompany(5))).toBeLessThan(getCost(withUsual(5), makeCompany(5)))
  // What the best know costs the same, whoever is behind them.
  expect(getCost(withUsual(3), makeCompany(5))).toBe(getCost(withUsual(1), makeCompany(5)))
  expect(getEntryLevel(withUsual(20), 'cars', 0)).toBeGreaterThan(1)
  expect(getEntryLevel(withUsual(20), 'cars', 1)).toBe(20)
})

test('a technology officer leads the market or catches up fast, by what they learned', () => {
  const industry = INDUSTRIES.find(({ goodId }) => goodId === 'cars')
  const [person] = KEY_GRADES.technology ?? []
  const [follower, lab] = getSkillTree('technology').branches
  if (!industry || !person || !lab || !follower) throw new Error('Nobody')
  const cost = (usual: number, branch?: SkillBranch) => {
    const perks = (branch ? (getPaths(branch)[0] ?? []) : []).map(({ id }) => id)
    const officer = { ...asPerson(person), role: 'technology', level: 1, xp: 0, perks, skillPlan: [], items: [], feats: {} }
    const factory = { ...createFactory(industry), keyPeople: { technology: officer } }
    return getCost(withUsual(usual), { ...makeCompany(5), factory })
  }
  expect(cost(1, lab)).toBeLessThan(cost(1))
  expect(cost(1, lab)).toBeLessThan(cost(1, follower))
  expect(cost(10, follower)).toBeLessThan(cost(10, lab))
})

test('what one level wins on the market, others lose', () => {
  const supply = [0.2, 0.5, 0.3]
  const pressures = getPressures(supply, [0.5, 0.2, 0.1, 0.2])
  expect(pressures.reduce((sum, p, i) => sum + p * (supply[i] ?? 0), 0)).toBeCloseTo(0)
  // Too much of the best while the simplest is sold out: level 1 is worth more than level 3.
  const [low = 0, , high = 0] = getPressures([0.1, 0.1, 0.8], [0.4, 0.1, 0.1, 0.4])
  expect(low).toBeGreaterThan(high)
  // When everyone makes the same, nobody has an edge.
  expect(getPressures([1], [0.5, 0.5])).toEqual([0])
})

test('better products win customers from rivals who make the same', () => {
  const state = createInitialState(1)
  const companies = { ...state.companies, a: makeCompany(6), b: makeCompany(3) }
  const world: GameState = { ...state, companies, goods: { ...state.goods, ...withUsual(4) } }
  const demand = getDemand(world)
  expect(demand(companies.a, 'a')).toBeGreaterThan(demand(companies.b, 'b') * 1.2)
  // Someone who stays behind keeps a part of the customers.
  expect(demand(makeCompany(1), 'b')).toBeGreaterThan(demand(companies.b, 'b') / 3)
})

test('the usual research is part of the normal costs, and only the difference counts', () => {
  const state = createInitialState(1)
  const withEffort = (effort: number): CompanyState => ({
    ...makeCompany(1),
    departments: { research: { skill: 50, budgetAnnual: 0, fund: 0, effort } },
  })
  const getProfit = (company: CompanyState) => getResults(state, company).profitAnnual
  expect(getProfit(withEffort(1))).toBeCloseTo(getProfit(makeCompany(1)))
  expect(getProfit(withEffort(2))).toBeLessThan(getProfit(withEffort(1)))
  expect(getProfit(withEffort(0))).toBeGreaterThan(getProfit(withEffort(1)))
})

test('the world learns step by step, and nobody outruns the inputs', { tags: 'slow', timeout: 60_000 }, () => {
  const state = runDays(createInitialState(5), 252 * 5)
  const usual = GOODS.filter(({ id }) => getBestLevel(state.companies, id) > 0).map(({ id }) =>
    getUsualLevel(state.goods, id),
  )
  expect(Math.min(...usual)).toBeGreaterThan(1.5)
  expect(Math.max(...usual)).toBeLessThan(10)
  const levels = Object.values(state.companies).flatMap(({ lines }) => lines.map((l) => l.quality))
  expect(new Set(levels).size).toBeGreaterThan(3)
  for (const { lines } of Object.values(state.companies)) {
    for (const { quality, technology } of lines) expect(quality).toBeLessThanOrEqual(technology)
  }
  expect(state.journal.some(({ kind }) => kind === 'breakthrough')).toBe(true)
  for (const { id } of getMarket(state).stocks) {
    const page = getCompanyPage(state, id)
    for (const { quality } of page?.products ?? []) expect(quality?.level).toBeGreaterThanOrEqual(1)
  }
  expect(reload(state)).toEqual(state)
})

test('when the good inputs are gone, products get worse until they are back', () => {
  const start = createInitialState(1)
  const only = { cars: makeCompany(6) }
  const parts = (level: number): CompanyState => ({
    ...makeCompany(level),
    lines: makeCompany(level).lines.map((line) => ({ ...line, goodId: 'car-parts' })),
  })
  const run = (level: number) =>
    runDays({ ...start, companies: { ...only, parts: parts(level) } }, 1).companies.cars?.lines[0]
  expect(run(5)?.quality).toBe(6)
  expect(run(2)?.quality).toBe(3)
  expect(run(2)?.technology).toBe(6)
  expect(getNeededLevel(6)).toBe(5)
})

test('the player picks an effort, and a broken save keeps nothing impossible', () => {
  const founded = foundCompany(createInitialState(1), 'clothing', 'Mine')
  if (!founded.ok) throw new Error(founded.error)
  expect(setDepartmentEffort(founded.state, 'research', 2).ok).toBe(false)
  const company = getMainCompany(founded.state)
  if (!company) throw new Error('No company')
  const site = { id: 1, tierId: 'workshop', status: 'open' as const, permitTick: 0, lines: 0, usedTo: 0, building: [], upgrades: [], team: createTeam() }
  const open = { ...company.company, factory: { ...company.factory, sites: [site] } }
  const built = { ...founded.state, companies: { ...founded.state.companies, [company.id]: open } }
  const hired = hireManager(built, MANAGER_GRADES[0]?.id ?? '')
  if (!hired.ok) throw new Error(hired.error)
  const { state } = hired
  const set = setDepartmentEffort(state, 'research', 2)
  if (!set.ok) throw new Error(set.error)
  const main = getMainCompany(set.state)
  expect(main && getExtraResearch(main.company)).toBeGreaterThan(0)
  expect(setDepartmentEffort(state, 'research', 77).ok).toBe(false)
  expect(setDepartmentEffort(state, 'training', 2).ok).toBe(false)
  expect(reload(set.state)).toEqual(set.state)
  const goods = { ...state.goods, cars: { price: 1, quality: { usual: -5, margin: 9, pressure: ['x', 7] } } }
  expect(reload({ ...state, goods })?.goods.cars?.quality).toEqual({
    usual: 1,
    margin: 1,
    record: 1,
    pressure: [0, 1],
  })
})
