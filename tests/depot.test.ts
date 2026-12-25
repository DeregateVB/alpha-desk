import { expect, it } from 'vitest'
import { createAt } from '../balance/stations'
import { DEPOT_RANGES } from '../src/data/depot'
import { addPoint, getDepotPoint, getLots } from '../src/engine/depot'
import { migrateSave } from '../src/engine/save'
import { getDepotCurve, getDepotEntries, getDepotStock, getDepotSummary } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'
import { getTabs } from '../src/engine/worlds'
import type { DepotPoint } from '../src/types/game'
import { runDays } from './helpers'

const start = createAt(50)(3)
const later = runDays(start, 40)

it('shows every share once, whichever way it is put together', () => {
  const { holdings } = later.accounts.firm
  const lots = getLots(later, 'firm')
  expect(lots.length).toBeGreaterThan(0)
  for (const [id, { shares }] of Object.entries(holdings)) {
    expect(lots.filter(({ assetId }) => assetId === id).reduce((sum, lot) => sum + lot.shares, 0)).toBeCloseTo(shares, 5)
  }
  const { worth } = getDepotSummary(later)
  for (const page of ['stocks', 'traders', 'industries'] as const) {
    const entries = getDepotEntries(later, 'firm', page)
    expect(entries.reduce((sum, entry) => sum + entry.worth, 0)).toBeCloseTo(worth, 2)
    expect(entries.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1, 5)
  }
})

it('counts what sales really brought, clumsy orders included', () => {
  let state = runDays(createAt(200)(3), 1)
  const before = state
  const known = new Set(state.desk.trades)
  const getSales = () => {
    const people = new Set(state.staff.filter(({ accountId }) => accountId === 'firm').map(({ id }) => id))
    return state.desk.trades.filter((trade) => trade.profit !== null && !known.has(trade) && people.has(trade.traderId))
  }
  for (let i = 0; i < 10 && getSales().length < 3; i++) state = runDays(state, 4)
  expect(getSales().length).toBeGreaterThan(0)
  const sold = getSales().reduce((sum, { profit }) => sum + (profit ?? 0), 0)
  const totals = (at: typeof state) => at.accounts.firm.stats.totalDividends + getDepotSummary(at).gain
  const earned = getDepotPoint(state, 'firm')[2] - getDepotPoint(before, 'firm')[2]
  expect(earned).toBeCloseTo(sold + totals(state) - totals(before), 0)
})

it('keeps its curves in a save, and never lets them grow without end', () => {
  const loaded = migrateSave(JSON.parse(JSON.stringify(later)))
  expect(loaded?.depot).toEqual(later.depot)
  expect(getDepotCurve(later, 'firm', 'minutes')?.points.length).toBeGreaterThan(2)
  for (const range of DEPOT_RANGES) {
    let points: DepotPoint[] = []
    for (let i = 0; i < 1_000; i++) points = addPoint(range, points, [i, i, i])
    expect(points.length).toBeLessThanOrEqual(range.points)
    expect(points.at(-1)?.[0]).toBeGreaterThan(900)
    if (range.isEndless) expect(points[0]?.[0]).toBe(0)
  }
})

it('says who holds a stock and what they think of it now', () => {
  const isHere = (id: string) => later.staff.some((person) => person.id === id && person.role === 'trader' && person.accountId === 'firm')
  const entry = getDepotEntries(later, 'firm', 'stocks').find(({ lots }) => lots.some(({ holder }) => isHere(holder.id)))
  const lot = entry?.lots.find(({ holder }) => isHere(holder.id))
  if (!entry || !lot) throw new Error('Nobody holds anything')
  const { stories, opinions } = getDepotStock(later, 'firm', entry.id)
  expect(stories.has(lot.key)).toBe(true)
  expect(opinions.has(lot.holder.id)).toBe(true)
})

it('appears with the first shares', () => {
  const has = (state: typeof start) => getTabs('firm', state).some(({ id }) => id === 'depot')
  expect(has(createInitialState(1))).toBe(false)
  expect(has(start)).toBe(true)
})
