import { CHAIN_STEPS, DAYS_PER_YEAR, DESK_HORIZON_DAYS, MEAN_REVERSION_PER_YEAR, SMALLEST_CHAIN } from '../data/config'
import type { GameState, GoodId, GoodsState, StockDefinition, ThoughtChain } from '../types/game'
import { getStockCompany } from './company'
import { getGoodPrice, getRecipe } from './goods'
import { forecastGoods } from './goodsMarket'
import { getExpectedValue } from './investors'
import { clampPrice } from './market'

/**
 * What follows from the prices of today: dear oil makes transport dearer after a while, and
 * then whoever ships a lot earns less. Everyone can see the first price. Only somebody who
 * thinks on knows about the rest before the stock moves. It is the truth, and what a trader
 * makes of it is up to `opinions.ts`.
 */

const STEPS = CHAIN_STEPS.map((part) => Math.round(part * DESK_HORIZON_DAYS))

/** Part of a change after `from` days that is in the price of a stock at the end. */
const getArrived = (from: number): number =>
  1 - Math.exp((-MEAN_REVERSION_PER_YEAR * (DESK_HORIZON_DAYS - from)) / DAYS_PER_YEAR)

/** All traders of a day share the same forecast. Prices of goods are replaced and never edited. */
const forecasts = new WeakMap<GoodsState, GoodsState[]>()
function getForecast(state: GameState): GoodsState[] {
  const known = forecasts.get(state.goods)
  if (known) return known
  const forecast = forecastGoods(state, STEPS)
  forecasts.set(state.goods, forecast)
  return forecast
}

/** How far a stock is going to move because of prices of goods that are still on their way. */
export function getChainMove(state: GameState): (def: StockDefinition) => number {
  const later = getForecast(state).map((goods) => ({ ...state, goods }))
  return (def) => {
    let before = Math.log(clampPrice(def, getExpectedValue(state, def)))
    let move = 0
    later.forEach((then, i) => {
      const value = Math.log(clampPrice(def, getExpectedValue(then, def)))
      move += (value - before) * getArrived(((STEPS[i - 1] ?? 0) + (STEPS[i] ?? 0)) / 2)
      before = value
    })
    return Math.abs(move) < SMALLEST_CHAIN ? 0 : move
  }
}

/** Longer ones are hard to follow, and some go in circles. */
const LONGEST = 3

/** The goods behind it, the first cause first. Null if there is nothing to tell. */
export function getChain(state: GameState, def: StockDefinition): ThoughtChain | null {
  const later = getForecast(state)
  /** How far it is off its normal price over that time. */
  const getLevel = (id: GoodId) => later.reduce((sum, goods) => sum + getGoodPrice({ goods }, id) - 1, 0) / later.length
  const getChange = (id: GoodId) => getLevel(id) + 1 - getGoodPrice(state, id)
  const { lines, netMargin } = getStockCompany(state, def)
  const parts = lines.flatMap(({ goodId, share }) => [
    { goodId, isSold: true, size: share * getChange(goodId) },
    ...getRecipe(goodId).map((input) => ({ goodId: input.goodId, isSold: false, size: share * input.share * (1 - netMargin) * getChange(input.goodId) })),
  ])
  const [last] = parts.sort((a, b) => Math.abs(b.size) - Math.abs(a.size))
  if (!last || last.size === 0) return null
  const goodIds = [last.goodId]
  while (goodIds.length < LONGEST) {
    const [link = ''] = goodIds
    const sign = Math.sign(getChange(link))
    // What is already dear makes the next one dearer.
    const [cause] = getRecipe(link)
      .map(({ goodId, share }) => ({ goodId, size: sign * share * getLevel(goodId) }))
      .sort((a, b) => b.size - a.size)
    if (!cause || cause.size < SMALLEST_CHAIN || goodIds.includes(cause.goodId)) break
    goodIds.unshift(cause.goodId)
  }
  // Only the last one is about to change. The others are dear or cheap, and stay so for a while.
  const isDearer = (id: GoodId, i: number) => (i === goodIds.length - 1 ? getChange(id) > 0 : getLevel(id) > 0)
  return { links: goodIds.map((goodId, i) => ({ goodId, isDearer: isDearer(goodId, i) })), isSold: last.isSold }
}
