import {
  BUYER_PATIENCE,
  DAYS_PER_YEAR,
  MAX_SHORTAGE,
  OUTSIDE_SALES,
  PARTS_PULL,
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

/** The products that a part goes into, by how much of it they take. Weights sum to 1. */
const PART_USERS: ReadonlyMap<GoodId, readonly { goodId: GoodId; weight: number }[]> = new Map(
  OWN_MARKETS.map(({ id }) => {
    const users = OWN_MARKETS.flatMap(({ id: goodId, inputs }) => {
      const share = inputs.reduce((sum, input) => (input.goodId === id ? sum + input.share : sum), 0)
      return share > 0 ? [{ goodId, weight: share }] : []
    })
    const total = users.reduce((sum, { weight }) => sum + weight, 0)
    return [id, users.map(({ goodId, weight }) => ({ goodId, weight: weight / total }))]
  }),
)

/** Makers whose products are wanted order more parts, so a shortage moves up the chain. */
const getPull = (goods: GoodsState, goodId: GoodId): number =>
  (PART_USERS.get(goodId) ?? []).reduce(
    (sum, user) => sum + PARTS_PULL * user.weight * getShortage(goods, user.goodId),
    0,
  )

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
    const shortage = Math.min(MAX_SHORTAGE, Math.max(-MAX_SHORTAGE, gap + getPull(state.goods, id)))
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
export function getShortagePushes({ goods }: GameState): Record<GoodId, number> {
  const pushes: Record<GoodId, number> = {}
  for (const { id, market } of OWN_MARKETS) {
    pushes[id] = SHORTAGE_PRICE * (market?.swing ?? 1) * getShortage(goods, id)
  }
  return pushes
}
