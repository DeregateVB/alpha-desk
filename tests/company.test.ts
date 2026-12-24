import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { DAYS_PER_YEAR } from '../src/data/config'
import { GOODS, GOODS_BY_ID } from '../src/data/goods'
import { COURSE_PRICE } from '../src/data/skillCurves'
import { lasts } from '../src/data/pace'
import { createCompany, getFairValue, getResults } from '../src/engine/company'
import { getBottleneck } from '../src/engine/companyEffects'
import { readCurve } from '../src/engine/decision'
import { startEvent } from '../src/engine/events'
import { getGoodPrice } from '../src/engine/goods'
import { changeOwner, getControl, PLAYER_ID } from '../src/engine/ownership'
import { getInputQuality, getLineQuality, getQualityDemand, shareOutSupply } from '../src/engine/quality'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import {
  changeWorkers,
  countWorkers,
  createWorkers,
  getWorkersNeeded,
  getWorkerTotals,
} from '../src/engine/workforce'
import type { CompanyState, GameState, ProductLine } from '../src/types/game'
import { runDays } from './helpers'

const reload = (state: unknown) => migrateSave(JSON.parse(JSON.stringify(state)))
const stock = (id: string) => {
  const def = STOCKS.find((s) => s.id === id)
  if (!def) throw new Error(id)
  return def
}
const makeCompany = (productId: string, change: Partial<CompanyState> = {}): CompanyState => ({
  ...createCompany('Test', { productId, revenueAnnual: 20_000_000, netMargin: 0.1 }),
  ...change,
})
const withCompany = (state: GameState, id: string, company: CompanyState): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: company },
})
const get = (state: GameState, id: string): CompanyState => {
  const company = state.companies[id]
  if (!company) throw new Error(id)
  return company
}

// Goods -----------------------------------------------------------------------

test.each(GOODS.map((good) => [good.id, good] as const))('%s has a sound recipe', (_, good) => {
  const total = good.inputs.reduce((sum, { share }) => sum + share, 0)
  expect(total).toBeLessThanOrEqual(1 + 1e-9)
  for (const { goodId, share } of good.inputs) {
    expect(GOODS_BY_ID.has(goodId), goodId).toBe(true)
    expect(share).toBeGreaterThan(0)
  }
  // Otherwise a price change could grow on its way around.
  expect(good.passOn).toBeLessThan(1)
  expect(good.delayDays).toBeGreaterThanOrEqual(1)
})

test('every company makes a good that exists', () => {
  for (const def of STOCKS) expect(GOODS_BY_ID.has(def.company.productId), def.id).toBe(true)
})

test('dearer oil spreads to power, transport and what is made with them, then fades', { timeout: 60_000 }, () => {
  // The same game with and without the shock, so chance cancels out.
  const start = createInitialState(3)
  const shock = startEvent(start, 'oil-shock', { reach: 'sector', sector: 'Energy' })
  const rise = (id: string, days: number) =>
    getGoodPrice(runDays(shock, days), id) / getGoodPrice(runDays(start, days), id) - 1
  const peak = lasts('short', 1.5)
  expect(rise('oil', lasts('short', 0.5))).toBeLessThan(rise('oil', peak))
  expect(rise('oil', peak)).toBeGreaterThan(0.2)
  expect(rise('power', peak)).toBeGreaterThan(rise('metals', peak))
  expect(rise('metals', peak)).toBeGreaterThan(rise('software', peak))
  expect(rise('software', peak)).toBeGreaterThanOrEqual(0)
  expect(Math.abs(rise('oil', lasts('medium', 0.6)))).toBeLessThan(0.01)
})

test('prices of goods stay near normal for a long time', { timeout: 120_000 }, () => {
  let state = createInitialState(11)
  const logs: number[] = []
  for (let month = 0; month < 120; month++) {
    state = runDays(state, 21)
    for (const { id } of GOODS) logs.push(Math.log(getGoodPrice(state, id)))
  }
  expect(Math.abs(logs.reduce((sum, log) => sum + log, 0) / logs.length)).toBeLessThan(0.02)
  expect(Math.max(...logs.map(Math.abs))).toBeLessThan(Math.log(2))
})

// One model -------------------------------------------------------------------

test('at normal prices every stock is worth its base price', () => {
  const state = createInitialState(1)
  for (const def of STOCKS) expect(getFairValue(state, def)).toBeCloseTo(def.basePrice)
})

test('the same price jump hits companies by what they make and how thin their margin is', () => {
  const start = createInitialState(1)
  const dearOil = { ...start, goods: { ...start.goods, oil: { price: 1.3 } } }
  const profitChange = (company: CompanyState) =>
    getResults(dearOil, company).profitAnnual / getResults(start, company).profitAnnual - 1
  expect(profitChange(makeCompany('oil'))).toBeGreaterThan(0)
  expect(profitChange(makeCompany('chemicals'))).toBeLessThan(-0.5)
  expect(profitChange(makeCompany('software'))).toBeCloseTo(0)
  expect(profitChange(makeCompany('crops', { netMargin: 0.05 }))).toBeLessThan(
    profitChange(makeCompany('crops', { netMargin: 0.3 })),
  )
})

test('a takeover changes only the owner', () => {
  const start = createInitialState(1)
  const own = { ...makeCompany('machines'), ownerId: PLAYER_ID }
  const { companies } = withCompany(start, 'mine', own)
  const after = changeOwner(companies, 'irnc', 'mine')
  if (!after) throw new Error('Refused')
  expect(getControl(after, 'mine')).toBe('main')
  expect(getControl(companies, 'irnc')).toBe('other')
  expect(getControl(after, 'irnc')).toBe('subsidiary')
  expect({ ...after.irnc, ownerId: null }).toEqual(companies.irnc)

  // A subsidiary of a subsidiary counts too. Circles and unknown owners do not work.
  const chain = changeOwner(after, 'lith', 'irnc')
  expect(getControl(chain ?? {}, 'lith')).toBe('subsidiary')
  expect(changeOwner(chain ?? {}, 'mine', 'lith')).toBeUndefined()
  expect(changeOwner(companies, 'irnc', 'nobody')).toBeUndefined()
})

// Workers and officers --------------------------------------------------------

test('the workers limit the output, and trained ones get more done', () => {
  const state = createInitialState(1)
  const company = makeCompany('machines')
  const needed = Math.round(getWorkersNeeded(company))
  const results = (workers: CompanyState['workers']) => getResults(state, { ...company, workers })
  const normal = results(null)
  expect(results(createWorkers(needed)).profitAnnual / normal.profitAnnual).toBeCloseTo(1, 1)

  const short = { ...company, workers: createWorkers(needed * 0.8) }
  expect(results(short.workers).revenueAnnual / normal.revenueAnnual).toBeCloseTo(0.8, 1)
  expect(getBottleneck(short)).toBe('workers')
  expect(results(createWorkers(needed * 1.2)).profitAnnual).toBeLessThan(normal.profitAnnual)

  // The example with 100 workers from the idea map.
  const mix = getWorkerTotals({ helper: 40, trained: 30, skilled: 20, expert: 10 })
  expect(mix.output).toBeCloseTo(117.5)
  expect(mix.wages).toBeCloseTo(110.4)
  expect(changeWorkers({ helper: 5, trained: 5, skilled: 0, expert: 0 }, -7)).toEqual({
    helper: 0,
    trained: 3,
    skilled: 0,
    expert: 0,
  })
})

/** Average profit per year of a company whose demand rises and falls, over some games. */
function runWithOfficer(skill: number, budgetAnnual: number, years = 2): number {
  const GAMES = 6
  let total = 0
  for (let seed = 1; seed <= GAMES; seed++) {
    const base = makeCompany('machines')
    const department = { skill, budgetAnnual, fund: 0 }
    let state = withCompany(createInitialState(seed), 'mine', {
      ...base,
      workers: createWorkers(Math.round(getWorkersNeeded(base))),
      departments: { hiring: { ...department, budgetAnnual: 0 }, training: department },
    })
    const steps = (years * DAYS_PER_YEAR) / 5
    for (let step = 0; step < steps; step++) {
      const demand = Math.floor(step / 12) % 2 === 0 ? 0.75 : 1.2
      const company = { ...get(state, 'mine'), revenueAnnual: base.revenueAnnual * demand }
      state = runDays(withCompany(state, 'mine', company), 5)
      total += getResults(state, get(state, 'mine')).profitAnnual / steps / GAMES
    }
  }
  return total
}

test('better officers earn the company clearly more', () => {
  const profits = [1, 20, 50, 99].map((skill) => runWithOfficer(skill, 100_000))
  profits.slice(1).forEach((profit, i) => expect(profit).toBeGreaterThan(profits[i] ?? 0))
}, 300_000)

test('a training budget is spent on courses and nothing else', () => {
  const base = makeCompany('machines')
  const count = Math.round(getWorkersNeeded(base))
  // Who loses orders trains fewer people, so one game alone says little.
  const seeds = [1, 2, 3, 4]
  const trained = seeds.map((seed) => {
    const state = runDays(
      withCompany(createInitialState(seed), 'mine', {
        ...base,
        workers: createWorkers(count),
        departments: { training: { skill: 99, budgetAnnual: 60_000, fund: 0 } },
      }),
      DAYS_PER_YEAR,
    )
    const { workers, departments } = get(state, 'mine')
    expect(countWorkers(workers ?? {})).toBe(count)
    expect(departments.training?.fund).toBeLessThan(10_000)
    return count - (workers?.helper ?? 0)
  })
  // A course costs 1,500 with an average officer, and the best officer pays about half.
  expect(trained.reduce((sum, people) => sum + people, 0) / seeds.length).toBeGreaterThan(50)
  expect(Math.max(...trained)).toBeLessThanOrEqual(60_000 / (1_500 * readCurve(COURSE_PRICE, 99)))
}, 60_000)

// Quality ---------------------------------------------------------------------

const makeLine = (goodId: string, quality: number, technology = quality): ProductLine => ({
  goodId,
  share: 1,
  quality,
  technology,
  suppliers: {},
})

test('quality is limited by the aim, the technology and the worst key input', () => {
  const machines = makeLine('machines', 5)
  const companies = {
    steel: makeCompany('metals', { lines: [makeLine('metals', 4)] }),
    ownSteel: makeCompany('metals', { lines: [makeLine('metals', 1)] }),
    parts: makeCompany('electronics', { lines: [makeLine('electronics', 4)] }),
  }
  expect(getLineQuality(companies, machines)).toBe(5)
  expect(getLineQuality(companies, { ...machines, aim: 3 })).toBe(3)
  // Great parts do not help someone who cannot make more of them.
  expect(getLineQuality(companies, { ...machines, technology: 1 })).toBe(1)
  // Bound to the own, weaker subsidiary.
  expect(getLineQuality(companies, { ...machines, suppliers: { metals: 'ownSteel' } })).toBe(2)
  expect(getInputQuality(companies, machines, 'crops')).toBe(Infinity)
})

test('nobody asks for parts that are better than anyone can use', () => {
  const companies = {
    simple: makeCompany('machines', { lines: [makeLine('machines', 1)] }),
    good: makeCompany('machines', { lines: [makeLine('machines', 3, 5)] }),
  }
  const demand = getQualityDemand(companies, 'metals')
  expect(demand[0]).toBeGreaterThan(0)
  expect(demand[1]).toBeCloseTo(demand[0] ?? 0)
  expect(demand).toHaveLength(2)
})

test('better parts fill in when the right ones are sold out, but never worse ones', () => {
  expect(shareOutSupply([0, 0, 10, 0], [5, 5, 6, 8])).toEqual({
    sold: [0, 0, 6, 4],
    unmet: [0, 0, 0, 0],
  })
  // Whoever needs level 4 gets it before those who only fall back on it.
  expect(shareOutSupply([0, 0, 10, 8], [5, 5, 6, 8])).toEqual({
    sold: [0, 0, 6, 8],
    unmet: [0, 0, 4, 0],
  })
})

test('levels can climb far, and a newcomer gets in one level above its suppliers', () => {
  const companies = {
    leader: makeCompany('metals', { lines: [makeLine('metals', 39)] }),
    parts: makeCompany('electronics', { lines: [makeLine('electronics', 39)] }),
    small: makeCompany('machines', { lines: [makeLine('machines', 1)] }),
  }
  expect(getLineQuality(companies, makeLine('machines', 40))).toBe(40)
  expect(getLineQuality(companies, makeLine('machines', 41))).toBe(40)
  // The low end keeps its own demand.
  expect(getQualityDemand(companies, 'metals')[0]).toBeGreaterThan(0)
  const state = { ...createInitialState(1), companies: { ...createInitialState(1).companies, ...companies } }
  expect(reload(state)?.companies.leader?.lines[0]?.technology).toBe(39)
})

// Adding and removing ---------------------------------------------------------

test('a company that is not on the stock market survives a reload', () => {
  const company = makeCompany('machines', {
    ownerId: PLAYER_ID,
    workers: createWorkers(50),
    departments: { hiring: { skill: 40, budgetAnnual: 0, fund: 0 } },
  })
  const state = runDays(withCompany(createInitialState(7), 'mine', company), 10)
  expect(reload(state)).toEqual(state)
})

test('a save survives when goods, tiers, departments and owners are gone', () => {
  const start = createInitialState(7)
  const mine = makeCompany('machines')
  const state = reload({
    ...start,
    goods: { ...start.goods, flax: { price: 9 }, oil: 'broken' },
    companies: {
      ...start.companies,
      nova: { ...start.companies.nova, lines: [{ goodId: 'flax', share: 1 }], ownerId: 'gone' },
      a: { ...mine, ownerId: 'b', workers: { helper: 3, robot: 4 }, departments: { cooking: {} } },
      b: { ...mine, ownerId: 'a' },
      broken: 5,
    },
  })
  if (!state) throw new Error('Not loaded')
  expect(state.goods).toEqual(start.goods)
  expect(state.companies.nova).toEqual(start.companies.nova)
  expect(state.companies.broken).toBeUndefined()
  expect(state.companies.a?.departments).toEqual({})
  expect(countWorkers(state.companies.a?.workers ?? {})).toBe(7)
  // One of the two links in the circle has to go.
  expect([state.companies.a?.ownerId, state.companies.b?.ownerId]).toContain(null)
  expect(getFairValue(state, stock('nova'))).toBeCloseTo(stock('nova').basePrice)
})
