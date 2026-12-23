import { GOOD_PRICE_RANGE } from '../data/config'
import { GOODS, GOODS_BY_ID } from '../data/goods'
import type { GameState, GoodId, GoodsState } from '../types/game'

/** Facts about goods. What moves their prices is in `goodsMarket.ts`. */

export const createGoods = (): GoodsState =>
  Object.fromEntries(GOODS.map(({ id }) => [id, { price: 1 }]))

export const clampGoodPrice = (price: number): number =>
  Number.isFinite(price) ? Math.min(GOOD_PRICE_RANGE, Math.max(1 / GOOD_PRICE_RANGE, price)) : 1

/** 1 = normal, also for a good that no longer exists. A price per quality level goes in here. */
export const getGoodPrice = ({ goods }: Pick<GameState, 'goods'>, id: GoodId): number =>
  goods[id]?.price ?? 1

export const getRecipe = (id: GoodId) => GOODS_BY_ID.get(id)?.inputs ?? []
