import { expect, test } from 'vitest'
import { getFinished, planChunks, readCheckpoint } from '../balance/checkpoint'
import type { Job, JobResult } from '../balance/types'
import { STOCKS } from '../src/data/assets'
import { HORIZON_ERAS } from '../src/data/horizons'
import { RIVAL_STANCES } from '../src/data/rivalStances'
import { SECTORS } from '../src/data/sectors'
import { getHorizonEra } from '../src/engine/horizons'
import { getAllocationPriority, getBorrowDragTotal, getCharterAttribution, getPrimaryQueueTier, isNewListing } from '../src/engine/mandates'
import { chooseStance, getRivalPressure, getRivalTier } from '../src/engine/rivalStance'
import { parseSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'

const start = createInitialState(7)

test('every industry has at least 20 stocks', () => {
  for (const { id } of SECTORS) expect(STOCKS.filter(({ sector }) => sector === id).length).toBeGreaterThanOrEqual(20)
})

test('only the first era can be reached, however well known the firm is', () => {
  expect(getHorizonEra(start).id).toBe('earth_core')
  expect(HORIZON_ERAS.filter(({ isOpen }) => isOpen)).toHaveLength(1)
  const opened = HORIZON_ERAS.map((era) => ({ ...era, isOpen: true, reputation: 0 }))
  expect(getHorizonEra(start, opened).id).toBe('post_earth_reserve')
})

test('a new firm is at the back of the line, and a spun-off company counts as new', () => {
  expect(getAllocationPriority(start)).toBe(0)
  expect(getPrimaryQueueTier(start).id).toBe('back')
  const spun = { ...start, journal: [{ tick: start.tick, kind: 'spunOff' as const, subjectId: 'spun-1', label: '' }] }
  expect(isNewListing(spun as typeof start, 'spun-1')).toBe(true)
})

test('charter results and borrow costs are kept through a save, and unknown charters are dropped', () => {
  const state = {
    ...start,
    desk: { ...start.desk, charterResults: { 'income-carry': { trades: 3, net: -40 }, gone: { trades: 1, net: 5 } } },
    options: { ...start.options!, seller: { premiums: 0, payouts: 0, borrow: 12 } },
  }
  const loaded = parseSave(JSON.stringify(state))!
  expect(getCharterAttribution(loaded)).toEqual({ 'income-carry': { trades: 3, net: -40 } })
  expect(getBorrowDragTotal(loaded)).toBe(12)
})

test('a founder grows more careful when money is dear, and keeps their mood through a save', () => {
  const [rival] = start.rivals.list
  const counts = (view: typeof start) => {
    const seen = { careful: 0, usual: 0, bold: 0 }
    for (let luck = 1; luck <= 200; luck++) seen[chooseStance(view, luck * 7919, 60, {}).stance]++
    return seen
  }
  expect(getRivalPressure(start)).toBeLessThanOrEqual(0)
  const stressed = { ...start, macro: { ...start.macro, regimeId: 'downturn', startedTick: start.tick } }
  expect(counts(stressed).careful).toBeGreaterThan(counts(start).careful)
  expect(RIVAL_STANCES.careful.budgetShare).toBeLessThan(1)
  const kept = { ...start, rivals: { ...start.rivals, list: [{ ...rival!, stance: 'careful' as const }] } }
  expect(parseSave(JSON.stringify(kept))!.rivals.list[0]!.stance).toBe('careful')
})

test('only a rich rival thinks of a larger office', () => {
  expect(getRivalTier(0).office).toBe('boutique-city-office')
  expect(getRivalTier(1e12).office).toBe('institutional-trading-floor')
})

test('a long run is cut into chunks of seeds and goes on where it stopped', () => {
  const jobs: Job[] = ['a', 'b'].flatMap((variantId) => [1, 2, 3].map((seed) => ({ scenarioId: 's', variantId, seed, years: 1 })))
  const play = (job: Job): JobResult => ({ job, values: {} })
  const [first, second, ...rest] = planChunks(jobs, [], 2)
  expect([first!.length, second!.length, rest.length]).toEqual([4, 2, 0])
  const done = first!.map(play)
  expect(planChunks(jobs, done, 2)).toEqual([second])
  expect(getFinished(jobs, done).seeds).toBe(2)
  const text = JSON.stringify({ version: 'v1', results: done })
  expect(readCheckpoint(text, 'v1')).toHaveLength(4)
  expect(readCheckpoint(text, 'v2')).toEqual([])
})
