import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { BANKRUPTCY_LOSS_DAYS, LAST_RESERVES } from '../src/data/config'
import { getStockCompany } from '../src/engine/company'
import { getCompanyPage } from '../src/engine/companyPage'
import { getExpectedValue, getNextReport } from '../src/engine/investors'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const def = STOCKS.find(({ id }) => id === 'nova') ?? STOCKS[0]!
const start = createInitialState(1)

/** What the first stock is worth by its next report, after some time with losses. */
function getWorth(lossDays: number, fixedCostsAnnual = 0): number {
  const company = { ...getStockCompany(start, def), lossDays, fixedCostsAnnual }
  const state = { ...start, companies: { ...start.companies, [def.id]: company } }
  return getExpectedValue(state, def, getNextReport(state, def))
}

test('a loss costs most of the price, and lasting losses take the rest step by step', () => {
  const usual = getWorth(0)
  const heavy = 2 * def.company.revenueAnnual
  const worth = [0, 0.25, 0.5, 0.75, 1].map((part) => getWorth(part * BANKRUPTCY_LOSS_DAYS, heavy))
  expect(worth[0]).toBeLessThan(0.5 * usual)
  expect(worth[0]).toBeGreaterThan(0.1 * usual)
  for (const [i, value] of worth.entries()) if (i > 0) expect(value).toBeLessThan(worth[i - 1] ?? 0)
  expect(worth.at(-1)).toBe(0)
  // A healthy company does not get dearer because it could be turned around.
  expect(getWorth(BANKRUPTCY_LOSS_DAYS / 2)).toBe(usual)
})

test('everyone can see a company run out of money before it closes', { tags: 'slow' }, () => {
  const company = {
    ...getStockCompany(start, def),
    fixedCostsAnnual: 2 * def.company.revenueAnnual,
    lossDays: Math.round(BANKRUPTCY_LOSS_DAYS * (1 - LAST_RESERVES)),
  }
  let state: GameState = { ...start, companies: { ...start.companies, [def.id]: company } }
  const labels = new Set<string>()
  let lastPage = getCompanyPage(state, def.id)
  for (let day = 0; day < BANKRUPTCY_LOSS_DAYS && state.companies[def.id]; day++) {
    lastPage = getCompanyPage(state, def.id) ?? lastPage
    state = runDays(state, 1)
    for (const { kind, targetId, label } of state.journal) if (kind === 'report' && targetId === def.id) labels.add(label)
  }
  expect(state.companies).not.toHaveProperty(def.id)
  expect(labels).toContain('Runs out of money')
  expect(lastPage?.facts.find(({ id }) => id === 'reserves')?.value).toBeLessThan(LAST_RESERVES)
})

test('an older save knows no reserves, and nobody takes that for a warning', () => {
  const state = runDays(start, 70)
  const reports = Object.fromEntries(
    Object.entries(state.reports).map(([id, { reserves: _, ...report }]) => [id, report]),
  )
  expect(Object.keys(reports).length).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify({ ...state, reports })))
  for (const { reserves } of Object.values(loaded?.reports ?? {})) expect(reserves).toBe(1)
})
