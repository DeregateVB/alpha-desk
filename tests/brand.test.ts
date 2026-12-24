import { expect, test } from 'vitest'
import { DAYS_PER_YEAR, NEW_BRAND, USUAL_BRAND } from '../src/data/config'
import { foundCompany, setMarketing } from '../src/engine/actions'
import {
  getBrand,
  getBrandKind,
  getBrandPremium,
  getWordSpeed,
} from '../src/engine/brand'
import { getDeservedBrand, updateBrands } from '../src/engine/brandStage'
import { getResults } from '../src/engine/company'
import { startEvent } from '../src/engine/events'
import { getMainCompany } from '../src/engine/factory'
import { getDemand } from '../src/engine/growth'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { BrandState, CompanyState, GameState } from '../src/types/game'
import { createTestFactory } from '../balance/setups'
import { runDays } from './helpers'

const get = (state: GameState, id: string): CompanyState => {
  const company = state.companies[id]
  if (!company) throw new Error(`No ${id}`)
  return company
}
const withBrand = (company: CompanyState, brand: Partial<BrandState>): CompanyState => ({
  ...company,
  brand: { level: USUAL_BRAND, usual: USUAL_BRAND, effort: 1, ...brand },
})
const put = (state: GameState, id: string, company: CompanyState): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: company },
})
const findStock = (state: GameState, kind: string): string => {
  const id = Object.keys(state.companies).find(
    (key) => !key.startsWith('founded') && getBrandKind(get(state, key)) === kind,
  )
  if (!id) throw new Error(kind)
  return id
}

test('a new game starts as before: usual brands change nothing', () => {
  const state = createInitialState(1)
  const company = get(state, findStock(state, 'brand'))
  expect(getResults(state, withBrand(company, {}))).toEqual(getResults(state, company))
})

test('a strong brand wins customers and asks more, and a reputation only wins customers', () => {
  const state = createInitialState(1)
  for (const kind of ['brand', 'reputation']) {
    const id = findStock(state, kind)
    const plain = get(state, id)
    const strong = withBrand(plain, { level: 90 })
    const next = put(state, id, strong)
    expect(getDemand(next)(strong, id)).toBeGreaterThan(getDemand(state)(plain, id) * 1.02)
    const gain = getResults(state, strong).profitAnnual / getResults(state, plain).profitAnnual
    if (kind === 'brand') expect(gain).toBeGreaterThan(1.1)
    else expect(gain).toBe(1)
  }
})

test('good quality, marketing, trust and filled orders make a brand', () => {
  const state = createInitialState(1)
  const company = withBrand(get(state, findStock(state, 'brand')), {})
  const deserved = (change: Partial<CompanyState>) => getDeservedBrand({ ...company, ...change }, state.goods)
  const better = company.lines.map((line) => ({ ...line, quality: line.quality + 2 }))
  expect(deserved({})).toBe(USUAL_BRAND)
  expect(deserved({ lines: better })).toBeGreaterThan(USUAL_BRAND)
  expect(deserved({ trust: 0.5 })).toBeLessThan(USUAL_BRAND)
  expect(deserved({ workers: {} })).toBeLessThan(USUAL_BRAND)

  const loud = { ...company.brand!, effort: 3 }
  const gain = deserved({ brand: loud }) - USUAL_BRAND
  expect(gain).toBeGreaterThan(0)
  // Advertising works better for a better product, and it costs money.
  expect(deserved({ brand: loud, lines: better }) - deserved({ lines: better })).toBeGreaterThan(gain)
  expect(getResults(state, { ...company, brand: loud }).costsAnnual).toBeGreaterThan(
    getResults(state, company).costsAnnual,
  )
})

test('a level rises slowly, falls faster, and a scandal takes a part at once', () => {
  const state = createInitialState(1)
  const id = findStock(state, 'brand')
  const mods = getModifiers(state)
  const yearOn = (level: number) => {
    let next = put(state, id, { ...withBrand(get(state, id), { level }), leader: null })
    for (let day = 0; day < DAYS_PER_YEAR; day++) next = updateBrands(next, 0, mods)
    return getBrand(get(next, id)).level - level
  }
  expect(yearOn(30)).toBeGreaterThan(3)
  expect(-yearOn(70)).toBeGreaterThan(yearOn(30))

  const before = put(state, id, withBrand(get(state, id), { level: 80 }))
  const after = startEvent(before, 'accounting-scandal', { reach: 'company', assetId: id })
  expect(getBrand(get(after, id)).level).toBeCloseTo(60)
})

test('what one brand earns more, its rivals earn less', { tags: 'slow' }, () => {
  const state = runDays(createInitialState(3), 2 * DAYS_PER_YEAR)
  const premiums = Object.values(state.companies).map(getBrandPremium)
  expect(Math.min(...premiums)).toBeLessThan(0)
  expect(Math.max(...premiums)).toBeGreaterThan(0)
  const levels = Object.values(state.companies).map((company) => getBrand(company).level)
  expect(levels.every((level) => level >= 1 && level <= 100)).toBe(true)
})

test('the player decides about marketing, a supplier cannot, and saves keep it', () => {
  const found = (industry: string) => {
    const result = foundCompany(createInitialState(1), industry, 'Peak')
    if (!result.ok) throw new Error(result.error)
    return result.state
  }
  expect(setMarketing(createInitialState(1), 2).ok).toBe(false)
  expect(setMarketing(found('car-parts'), 2).ok).toBe(false)
  expect(setMarketing(found('food'), 7).ok).toBe(false)
  const result = setMarketing(found('food'), 2)
  if (!result.ok) throw new Error(result.error)
  const state = runDays(result.state, 70)
  const company = getMainCompany(state)?.company
  expect(company?.brand?.effort).toBe(2)
  const id = getMainCompany(state)?.id ?? ''
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.companies[id]?.brand).toEqual(company?.brand)

  const broken = put(state, id, { ...company!, brand: { level: Number.NaN } as BrandState })
  const repaired = migrateSave(JSON.parse(JSON.stringify(broken)))
  expect(repaired?.companies[id]?.brand).toEqual({ level: USUAL_BRAND, usual: USUAL_BRAND, effort: 1 })
  expect(getMainCompany(found('food'))?.company.brand?.level).toBe(NEW_BRAND)
})

test('a good name brings a supplier customers faster, and an end product only by its brand', () => {
  const company = get(createInitialState(1), findStock(createInitialState(1), 'reputation'))
  const speed = (level: number) => getWordSpeed(withBrand(company, { level }))
  expect(speed(USUAL_BRAND)).toBe(1)
  expect(speed(90)).toBeGreaterThan(1.3)
  expect(speed(NEW_BRAND)).toBeLessThan(0.8)
  expect(speed(1)).toBeGreaterThan(0)

  const start = (industryId: string, level: number) => {
    const state = createTestFactory(3, { industryId, lines: 12, tierId: 'plant', managerId: 'manager-raul', budget: 0 })
    const main = getMainCompany(state)
    if (!main) throw new Error('No company')
    const ready = { ...withBrand(main.company, { level }), workers: null }
    return get(runDays(put(state, main.id, ready), 1), main.id).demandAnnual
  }
  expect(start('chips', 90)).toBeGreaterThan(start('chips', 20))
  expect(start('cars', 90)).toBeCloseTo(start('cars', 20))
})
