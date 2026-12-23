import {
  BUYER_PATIENCE,
  DAYS_PER_YEAR,
  MAX_SHORTAGE,
  OUTSIDE_SALES,
  SHORTAGE_ORDERS,
  SHORTAGE_PRICE,
  TICKS_PER_DAY,
} from '../data/config'
import { GOODS } from '../data/goods'
import type { GameModifiers, GameState, GoodId, GoodsState } from '../types/game'

/**
 * Goods with buyers and rivals of their own, such as each kind of computer. When there are
 * more buyers than goods, everyone sells more and at a better price. So makers grow and
 * founders join, until it is crowded and the best product to make is another one. Nothing
 * here is chance: buyers only come and go for a reason, such as an event.
 */

const OWN_MARKETS = GOODS.filter(({ market }) => market !== undefined)

/** Once per market day: how many buyers there are for what all companies sell. */
export function updateProductMarkets(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const sales = new Map<GoodId, number>(OWN_MARKETS.map(({ id }) => [id, OUTSIDE_SALES]))
  for (const { lines, revenueAnnual } of Object.values(state.companies)) {
    for (const { goodId, share } of lines) {
      const sum = sales.get(goodId)
      if (sum !== undefined) sales.set(goodId, sum + revenueAnnual * share)
    }
  }
  const goods = { ...state.goods }
  for (const [id, supply] of sales) {
    const good = goods[id]
    if (!good) continue
    const before = good.buyers?.annual ?? supply
    const gap = Math.log(before / supply)
    // Some give up, or find out what they could use it for.
    const annual = before * Math.exp((-gap * BUYER_PATIENCE) / DAYS_PER_YEAR)
    const shortage = Math.min(MAX_SHORTAGE, Math.max(-MAX_SHORTAGE, gap))
    goods[id] = { ...good, buyers: { annual, shortage } }
  }
  return { ...state, goods }
}

/** As a log. 0 = as many buyers as goods, also for a good without a market of its own. */
export const getShortage = (goods: GoodsState, goodId: GoodId): number =>
  goods[goodId]?.buyers?.shortage ?? 0

/** What a shortage adds to what each maker could sell, as a log. */
export const getShortageOrders = (goods: GoodsState, goodId: GoodId): number =>
  SHORTAGE_ORDERS * getShortage(goods, goodId)

/** A push source of `goodsMarket.ts`. */
export const getShortagePushes = ({ goods }: GameState): Record<GoodId, number> =>
  Object.fromEntries(
    OWN_MARKETS.map(({ id, market }) => [
      id,
      SHORTAGE_PRICE * (market?.swing ?? 1) * getShortage(goods, id),
    ]),
  )
