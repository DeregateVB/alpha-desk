import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../data/config'
import { GOODS } from '../data/goods'
import type { GameModifiers, GameState, GoodDefinition, GoodId, GoodsState } from '../types/game'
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

const PUSH_SOURCES: readonly GoodPushSource[] = [getEventGoodPushes, getShortagePushes]

const readPushes = (state: GameState) => PUSH_SOURCES.map((source) => source(state))

/** Where a price goes within a day if nothing new happens, as a log price. */
function getNextPrice(
  goods: Pick<GameState, 'goods'>,
  { id, inputs, passOn, delayDays }: GoodDefinition,
  pushes: ReturnType<typeof readPushes>,
): number {
  let costs = 0
  for (const { goodId, share } of inputs) costs += share * (getGoodPrice(goods, goodId) - 1)
  let target = passOn * Math.log1p(costs)
  for (const push of pushes) target += push[id] ?? 0
  const now = Math.log(getGoodPrice(goods, id))
  return now + (target - now) / Math.max(1, delayDays)
}

/**
 * The prices after each of these numbers of days, in order, as far as anyone can work them
 * out today: what is dear now passes on, and what pushes a price fades. Nothing new happens.
 */
export function forecastGoods(state: GameState, days: readonly number[]): GoodsState[] {
  let { goods } = state
  let day = 0
  return days.map((until) => {
    for (; day < until; day++) {
      const pushes = readPushes({ ...state, tick: state.tick + day * TICKS_PER_DAY })
      const before = { goods }
      goods = Object.fromEntries(
        GOODS.map((good) => [good.id, { ...goods[good.id], price: clampGoodPrice(Math.exp(getNextPrice(before, good, pushes))) }]),
      )
    }
    return goods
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
  const goods: GoodsState = {}
  let { rngState } = state
  for (const good of GOODS) {
    const { id, volatility } = good
    let move = 0
    if (volatility > 0) {
      const noise = nextGaussian(rngState)
      rngState = noise.rngState
      move = (volatility * noise.value) / Math.sqrt(DAYS_PER_YEAR)
    }
    const next = getNextPrice(state, good, pushes) + move
    goods[id] = { ...state.goods[id], price: clampGoodPrice(Math.exp(next)) }
  }
  return { ...state, goods, rngState }
}
