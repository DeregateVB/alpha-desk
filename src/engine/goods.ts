import { GOOD_PRICE_RANGE } from '../data/config'
import { GOODS, GOODS_BY_ID } from '../data/goods'
import type { CompanyState, GameState, GoodId, GoodsState } from '../types/game'

/** Facts about goods. What moves their prices is in `goodsMarket.ts`. */

export const createGoods = (): GoodsState =>
  Object.fromEntries(GOODS.map(({ id }) => [id, { price: 1 }]))

export const clampGoodPrice = (price: number): number =>
  Number.isFinite(price) ? Math.min(GOOD_PRICE_RANGE, Math.max(1 / GOOD_PRICE_RANGE, price)) : 1

/** 1 = normal, also for a good that no longer exists. A price per quality level goes in here. */
export const getGoodPrice = ({ goods }: Pick<GameState, 'goods'>, id: GoodId): number =>
  goods[id]?.price ?? 1

export const getRecipe = (id: GoodId) => GOODS_BY_ID.get(id)?.inputs ?? []

/** Longer chains matter less than anyone would notice, and some go in circles. */
const CHAIN_LENGTH = 4

/** Part of the costs of a product that ends up at the makers of a raw material. */
const followChain = (productId: GoodId, rawId: GoodId, steps: number): number =>
  getRecipe(productId).reduce((sum, { goodId, share }) => {
    if (goodId === rawId) return sum + share
    if (steps <= 1 || GOODS_BY_ID.get(goodId)?.raw) return sum
    return sum + share * followChain(goodId, rawId, steps - 1)
  }, 0)

const NEEDS: ReadonlyMap<GoodId, ReadonlyMap<GoodId, number>> = new Map(
  GOODS.map(({ id, inputs }) => {
    const needs = new Map<GoodId, number>()
    for (const { goodId, share } of inputs) needs.set(goodId, (needs.get(goodId) ?? 0) + share)
    for (const { id: rawId, raw } of GOODS) {
      const need = raw ? followChain(id, rawId, CHAIN_LENGTH) : 0
      if (need > 0) needs.set(rawId, need)
    }
    return [id, needs]
  }),
)

/**
 * Part of the costs of a product that a good stands for. A raw material also counts when
 * only the makers of its inputs need it: a car is made of ore, too.
 */
export const getNeed = (productId: GoodId, goodId: GoodId): number =>
  NEEDS.get(productId)?.get(goodId) ?? 0

/** The good that a company mainly makes. Undefined for one that makes nothing. */
export const getMainGood = ({ lines: [first, ...rest] }: Pick<CompanyState, 'lines'>): GoodId | undefined =>
  first && rest.reduce((main, line) => (line.share > main.share ? line : main), first).goodId

/** The industry of what it mainly makes. Undefined for goods that no company can make. */
export function getSector(company: Pick<CompanyState, 'lines'>): string | undefined {
  const goodId = getMainGood(company)
  return goodId && GOODS_BY_ID.get(goodId)?.sector
}

/** For the screen. A good that no longer exists shows its id. */
export const getGoodName = (id: GoodId): string => GOODS_BY_ID.get(id)?.name ?? id
