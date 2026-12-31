import { SAVE_VERSION } from '../src/engine/state'
import { afterEach, expect, test } from 'vitest'
import { DESK_HURDLE, DOUBT_AFTER_NO, DOUBT_TO_BUY, IMPRESSION_DAYS, LOOK_AGAIN_DAYS, NEWS_MOVE, QUIET_DAYS, QUIET_EASE, SECOND_THOUGHT_DAYS, TICKS_PER_DAY, TURNED_DOWN_DAYS } from '../src/data/config'
import { ASSETS_BY_ID } from '../src/data/assets'
import { createView } from '../src/engine/desk/trader'
import { findOrders } from '../src/engine/desk/options'
import { getLookAgainDays } from '../src/engine/looks'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { getDoubtToBuy, getDoubtToSell, getDoubtToStudy, getRestless, noteQuiet, noteSale, noteTurnedDown } from '../src/engine/secondThoughts'
import { getOutlooks } from '../src/engine/signals'
import { setSwitchedOff } from '../src/engine/switches'
import type { DeskPosition, GameState } from '../src/types/game'
import { createPerson, withStaff } from './helpers'

afterEach(() => setSwitchedOff())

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

const left = noteTurnedDown(start, trader.id, def.id)

test('whoever has studied something and left it does not pick it again at once', () => {
  expect(getDoubtToStudy(start, trader, def)).toBe(0)
  const doubt = getDoubtToStudy(left, trader, def)
  expect(doubt).toBeGreaterThan(0)
  expect(doubt).toBeLessThanOrEqual(DOUBT_AFTER_NO)
  // A hasty trader is the one who would come back to it all day.
  expect(getDoubtToStudy(left, { ...trader, archetypeId: 'day-trader' }, def)).toBeGreaterThan(0.9 * doubt)
  expect(getDoubtToStudy(later(left, TURNED_DOWN_DAYS / 2), trader, def)).toBeCloseTo(doubt / 2)
  expect(getDoubtToStudy(later(left, TURNED_DOWN_DAYS), trader, def)).toBe(0)
  expect(getDoubtToStudy(withPrice(left, 1 + 2 * NEWS_MOVE), trader, def)).toBe(0)
  // It is no doubt about buying, so a closer look judges it as it is.
  expect(getDoubtToBuy(left, trader, def)).toBe(0)
})

test('whoever finds no trade for long settles for less, up to a limit, and a trade ends it', () => {
  const quiet = noteQuiet(start, trader.id, false)
  const { from, full } = QUIET_DAYS
  expect(getRestless(start, trader.id, 1)).toBe(0)
  expect(getRestless(later(quiet, from), trader.id, 1)).toBe(0)
  expect(getRestless(later(quiet, (from + full) / 2), trader.id, 1)).toBeCloseTo(0.5)
  expect(getRestless(later(quiet, 100 * full), trader.id, 1)).toBe(1)
  expect(getRestless(later(quiet, full), trader.id, 0.2)).toBeCloseTo(0.2)
  // Looking on in vain does not start the time again.
  expect(noteQuiet(later(quiet, full), trader.id, false).desk.quiet).toEqual(quiet.desk.quiet)
  expect(noteQuiet(quiet, trader.id, true).desk.quiet).toEqual({})
})

test('a cautious trader with idle money makes a smaller trade in the end', () => {
  const mods = getModifiers(start)
  const look = (state: GameState) => {
    const view = createView(state, trader, state.accounts.firm, mods, getOutlooks(state, mods))
    return findOrders({ ...view, isStudied: true }).flatMap(({ choice: { order }, belief }) =>
      order.kind === 'buy' && (belief?.estimate ?? 0) > 0 ? [{ id: order.def.id, bar: order.bar, amount: order.shares * (state.assets[order.def.id]?.price ?? 0) }] : [])
  }
  const usual = look(start)
  const settled = look({ ...start, desk: { ...start.desk, quiet: { [trader.id]: start.tick - QUIET_DAYS.full * TICKS_PER_DAY } } })
  const more = settled.filter(({ bar }) => bar !== undefined)
  expect(more.length).toBeGreaterThan(0)
  expect(settled.length).toBeGreaterThan(usual.length)
  for (const { bar } of more) {
    expect(bar).toBeGreaterThanOrEqual(DESK_HURDLE * (1 - QUIET_EASE) - 1e-9)
    expect(bar).toBeLessThan(DESK_HURDLE)
  }
  expect(Math.max(...more.map(({ amount }) => amount))).toBeLessThan(Math.max(...usual.map(({ amount }) => amount)))
})

test('fast traders look around again sooner, but not before their impressions change', () => {
  const [usual, fast] = [getLookAgainDays(trader, 50), getLookAgainDays({ ...trader, archetypeId: 'day-trader' }, 50)]
  expect(usual).toBe(LOOK_AGAIN_DAYS)
  expect(fast).toBe(IMPRESSION_DAYS)
  expect(getLookAgainDays({ ...trader, archetypeId: 'macro-trader' }, 50)).toBe(LOOK_AGAIN_DAYS)
})

test('a save keeps what was left, an old one starts without it, and the switch turns it off', () => {
  const quiet = noteQuiet(left, trader.id, false)
  const saved = JSON.parse(JSON.stringify(quiet))
  expect(saved.saveVersion).toBe(SAVE_VERSION)
  expect(migrateSave(saved)?.desk).toMatchObject({ turnedDown: quiet.desk.turnedDown, quiet: quiet.desk.quiet })
  delete saved.desk.turnedDown
  delete saved.desk.quiet
  expect(migrateSave(saved)?.desk).toMatchObject({ turnedDown: {}, quiet: {} })
  setSwitchedOff(['feature:turnedDown'])
  expect(getDoubtToStudy(left, trader, def)).toBe(0)
  expect(getRestless(later(quiet, 1e4), trader.id, 1)).toBe(0)
})
