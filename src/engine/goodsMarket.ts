import { DAYS_PER_YEAR, TICKS_PER_DAY } from '../data/config'
import { GOODS } from '../data/goods'
import type { GameModifiers, GameState, GoodId, GoodsState } from '../types/game'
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

/**
 * Once per market day each price moves a part of the way to where its costs and
 * pushes want it. So one change spreads along the recipes, a little weaker and
 * later at each step.
 */
export function updateGoods(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const pushes = PUSH_SOURCES.map((source) => source(state))
  const goods: GoodsState = {}
  let { rngState } = state
  for (const { id, inputs, passOn, delayDays, volatility } of GOODS) {
    let costs = 0
    for (const { goodId, share } of inputs) costs += share * (getGoodPrice(state, goodId) - 1)
    let target = passOn * Math.log1p(costs)
    for (const push of pushes) target += push[id] ?? 0

    let move = 0
    if (volatility > 0) {
      const noise = nextGaussian(rngState)
      rngState = noise.rngState
      move = (volatility * noise.value) / Math.sqrt(DAYS_PER_YEAR)
    }
    const now = Math.log(getGoodPrice(state, id))
    const next = now + (target - now) / Math.max(1, delayDays) + move
    goods[id] = { ...state.goods[id], price: clampGoodPrice(Math.exp(next)) }
  }
  return { ...state, goods, rngState }
}
