import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../data/config'
import { GOODS } from '../data/goods'
import type { GameModifiers, GameState, GoodDefinition, GoodId, GoodsState } from '../types/game'
import { getCommodityPushes } from './commodities'
import { getEventGoodPushes } from './events'
import { clampGoodPrice, getGoodPrice } from './goods'
import { getShortagePushes } from './productMarkets'
import { nextGaussian } from './rng'

/**
 * Everything that pushes the price of a good besides its own costs, as a log move
 * per good. To let a system move these prices, add a source: large orders, full
 * storages and demand from the companies that need a good all belong here.
 */
export type GoodPushSource = (state: GameState) => Readonly<Record<GoodId, number>>

const PUSH_SOURCES: readonly GoodPushSource[] = [
  getEventGoodPushes,
  getShortagePushes,
  // Asked by name, because these two files need each other.
  (state) => getCommodityPushes(state),
]

/** Where each good is in `GOODS`, and with it in every list of prices here. */
const PLACES: ReadonlyMap<GoodId, number> = new Map(GOODS.map(({ id }, i) => [id, i]))

/** The recipes with places instead of ids, because a forecast goes through them thousands of times. */
const RECIPES = GOODS.map(({ inputs }) =>
  inputs.flatMap(({ goodId, share }) => {
    const place = PLACES.get(goodId)
    return place === undefined ? [] : { place, share }
  }),
)

/** One number per good, in the order of `GOODS`. */
function listGoods(read: (good: GoodDefinition, place: number) => number): Float64Array {
  const list = new Float64Array(GOODS.length)
  for (let i = 0; i < list.length; i++) {
    const good = GOODS[i]
    if (good) list[i] = read(good, i)
  }
  return list
}

/** One list per source. */
const readPushes = (state: GameState): Float64Array[] =>
  PUSH_SOURCES.map((source) => {
    const pushes = source(state)
    return listGoods(({ id }) => pushes[id] ?? 0)
  })

const readPrices = (state: Pick<GameState, 'goods'>): Float64Array =>
  listGoods(({ id }) => getGoodPrice(state, id))

/** Where a price goes within a day if nothing new happens, as a log price. */
function getNextPrice(
  prices: Float64Array,
  { passOn, delayDays }: GoodDefinition,
  place: number,
  pushes: readonly Float64Array[],
): number {
  let costs = 0
  for (const input of RECIPES[place] ?? []) costs += input.share * ((prices[input.place] ?? 1) - 1)
  let target = passOn * Math.log1p(costs)
  for (const push of pushes) target += push[place] ?? 0
  const now = Math.log(prices[place] ?? 1)
  return now + (target - now) / Math.max(1, delayDays)
}

/**
 * The prices after each of these numbers of days, in order, as far as anyone can work them
 * out today: what is dear now passes on, and what pushes a price fades. Nothing new happens.
 */
export function forecastGoods(state: GameState, days: readonly number[]): GoodsState[] {
  let prices = readPrices(state)
  let day = 0
  return days.map((until) => {
    for (; day < until; day++) {
      const pushes = readPushes({ ...state, tick: state.tick + day * TICKS_PER_DAY })
      const before = prices
      prices = listGoods((good, i) => clampGoodPrice(Math.exp(getNextPrice(before, good, i, pushes))))
    }
    return Object.fromEntries(GOODS.map(({ id }, i) => [id, { ...state.goods[id], price: prices[i] ?? 1 }]))
  })
}

/**
 * Once per market day each price moves a part of the way to where its costs and
 * pushes want it. So one change spreads along the recipes, a little weaker and
 * later at each step.
 */
export function updateGoods(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const pushes = readPushes(state)
  const prices = readPrices(state)
  const goods: GoodsState = {}
  let { rngState } = state
  for (const [i, good] of GOODS.entries()) {
    const { id, volatility } = good
    let move = 0
    if (volatility > 0) {
      const noise = nextGaussian(rngState)
      rngState = noise.rngState
      move = (volatility * noise.value) / Math.sqrt(DAYS_PER_YEAR)
    }
    const next = getNextPrice(prices, good, i, pushes) + move
    goods[id] = { ...state.goods[id], price: clampGoodPrice(Math.exp(next)) }
  }
  return { ...state, goods, rngState }
}
