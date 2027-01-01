import { afterEach, expect, test } from 'vitest'
import { setSwitchedOff } from '../src/engine/switches'
import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { getChain, getChainMove } from '../src/engine/chains'
import { startEvent } from '../src/engine/events'
import { getMainGood, getNeed } from '../src/engine/goods'
import { forecastGoods, updateGoods } from '../src/engine/goodsMarket'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { getStockCompany } from '../src/engine/company'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getPositionStory } from '../src/engine/tradeStory'
import type { GameState, StockDefinition } from '../src/types/game'

const calm = createInitialState(1)
const withDearOil: GameState = { ...calm, goods: { ...calm.goods, oil: { price: 1.8 } } }

test('a forecast follows the same rule as the real prices, and changes nothing', () => {
  const before = JSON.stringify(withDearOil)
  const [first, last] = forecastGoods(withDearOil, [1, 60])
  expect(JSON.stringify(withDearOil)).toBe(before)
  const real = updateGoods(withDearOil, TICK_DT, getModifiers(withDearOil)).goods
  // Transport has no chance of its own, so it has to be exact.
  expect(first?.transport?.price).toBeCloseTo(real.transport!.price, 10)
  expect(first!.transport!.price).toBeGreaterThan(1.01)
  expect(last!.oil!.price).toBeLessThan(1.8)
})

afterEach(() => setSwitchedOff())

test('an oil shock reaches those who never buy oil, and a trader can know it before', () => {
  // Good and bad times pull on raw materials too. Here only the event counts.
  setSwitchedOff(['feature:commodities'])
  const shock = startEvent(calm, 'oil-shock', { reach: 'sector', sector: 'Energy' })
  const { stocks } = getMarket(calm)
  expect(stocks.every((def) => getChainMove(calm)(def) === 0)).toBe(true)
  const move = getChainMove(shock)
  const goodOf = (def: StockDefinition) => getMainGood(getStockCompany(calm, def))!
  expect(stocks.filter((def) => goodOf(def) === 'oil').every((def) => move(def) > 0)).toBe(true)
  const longer = stocks.filter((def) => move(def) !== 0 && (getChain(shock, def)?.links.length ?? 0) > 1)
  expect(longer.length).toBeGreaterThan(0)
  for (const def of longer) {
    const { links, isSold } = getChain(shock, def)!
    expect(links[0]).toEqual({ goodId: 'oil', isDearer: true })
    const last = links.at(-1)!.goodId
    expect(isSold ? last === goodOf(def) : getNeed(goodOf(def), last) > 0).toBe(true)
  }
})

test('the story tells the chain, and it survives a save', () => {
  const chain = { links: [{ goodId: 'oil', isDearer: true }, { goodId: 'transport', isDearer: true }], isSold: false }
  const { id } = getMarket(calm).stocks[0]!
  const thought = { price: 1, signals: { chains: -0.05 }, expected: 0, believed: 0, tempted: 0, trap: null, read: { chains: -0.05 }, knows: 1, sure: 1, chain }
  const position = { traderId: 't', accountId: 'firm', assetId: id, shares: 1, costBasis: 1, costs: 0, openedTick: 0, research: null, thought }
  const lines = getPositionStory(position)!.chapters.flatMap((chapter) => chapter.lines)
  expect(lines).toContainEqual({ label: 'Thought ahead', parts: [{ text: 'Dear oil and gas, then dearer transport, which it needs', change: null }] })
  const trade = { tick: TICKS_PER_DAY, traderId: 't', traderName: 'T', assetId: id, actionType: 'buy' as const, shares: 1, total: 1, reason: 'chains', profit: null, thought }
  const raw = { ...calm, desk: { ...calm.desk, trades: [trade] } }
  expect(migrateSave(JSON.parse(JSON.stringify(raw)))?.desk.trades[0]?.thought).toEqual(thought)
})
