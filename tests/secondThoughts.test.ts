import { expect, test } from 'vitest'
import { DOUBT_TO_BUY, NEWS_MOVE, SECOND_THOUGHT_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { ASSETS_BY_ID } from '../src/data/assets'
import { migrateSave } from '../src/engine/save'
import { getDoubtToBuy, getDoubtToSell, noteSale } from '../src/engine/secondThoughts'
import type { DeskPosition, GameState } from '../src/types/game'
import { createPerson, withStaff } from './helpers'

const trader = createPerson('trader', 'tess', 50)
const start = withStaff(3, trader)
const def = [...ASSETS_BY_ID.values()].find(({ id, kind }) => kind === 'stock' && start.assets[id])
if (!def) throw new Error('No stock')
const later = (state: GameState, days: number): GameState => ({ ...state, tick: state.tick + days * TICKS_PER_DAY })
const withPrice = (state: GameState, mult: number): GameState => {
  const asset = state.assets[def.id]
  if (!asset) throw new Error('No price')
  return { ...state, assets: { ...state.assets, [def.id]: { ...asset, price: asset.price * mult } } }
}
const sold = noteSale(start, trader.id, def.id)

test('whoever has just sold something does not want it straight back', () => {
  expect(getDoubtToBuy(start, trader, def)).toBe(0)
  const doubt = getDoubtToBuy(sold, trader, def)
  expect(doubt).toBeGreaterThan(0)
  expect(doubt).toBeLessThanOrEqual(DOUBT_TO_BUY)
  expect(getDoubtToBuy(later(sold, SECOND_THOUGHT_DAYS / 2), trader, def)).toBeCloseTo(doubt / 2)
  expect(getDoubtToBuy(later(sold, SECOND_THOUGHT_DAYS), trader, def)).toBe(0)
})

test('something new ends the doubt', () => {
  const doubt = getDoubtToBuy(sold, trader, def)
  expect(getDoubtToBuy(withPrice(sold, 1 + NEWS_MOVE / 2), trader, def)).toBeLessThan(doubt)
  expect(getDoubtToBuy(withPrice(sold, 1 + 2 * NEWS_MOVE), trader, def)).toBe(0)
  const next = later(sold, 5)
  const report = { ...next.reports[def.id], tick: next.tick, revenueAnnual: 1, profitAnnual: 1, troubleAnnual: 0 }
  expect(getDoubtToBuy({ ...next, reports: { ...next.reports, [def.id]: report as GameState['reports'][string] } }, trader, def)).toBe(0)
})

test('a hasty trader hesitates less, but still does', () => {
  const hasty = { ...trader, archetypeId: 'day-trader' }
  expect(getDoubtToBuy(sold, hasty, def)).toBeLessThan(getDoubtToBuy(sold, trader, def))
  expect(getDoubtToBuy(sold, hasty, def)).toBeGreaterThan(0)
})

test('a trade that was only just opened gets a chance', () => {
  const price = start.assets[def.id]?.price ?? 1
  const position: DeskPosition = { traderId: trader.id, accountId: 'firm', assetId: def.id, shares: 2, costBasis: 2 * price, costs: 0, openedTick: start.tick, research: null }
  expect(getDoubtToSell(start, trader, def, position)).toBeGreaterThan(0)
  expect(getDoubtToSell(later(start, SECOND_THOUGHT_DAYS), trader, def, position)).toBe(0)
})

test('a save keeps what was sold, and drops what makes no sense', () => {
  const saved = JSON.parse(JSON.stringify(sold))
  expect(migrateSave(saved)?.desk.sold).toEqual(sold.desk.sold)
  saved.desk.sold = { [trader.id]: { nothing: { tick: 1, price: 1 }, [def.id]: { tick: 1, price: 'x' } }, nobody: { [def.id]: { tick: 1, price: 1 } } }
  expect(migrateSave(saved)?.desk.sold).toEqual({})
})
