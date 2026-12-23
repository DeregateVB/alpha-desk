import { QUALITY_BASE, QUALITY_PRICE, QUALITY_STEP, QUALITY_STRENGTH, WANTED_STRENGTH } from '../data/config'
import type { CompanyId, CompanyState, GoodId, GoodsState, ProductLine } from '../types/game'
import { getRecipe } from './goods'

/**
 * Facts about quality levels. The lowest of these counts: what the owner aims
 * for, what it knows how to make, and its worst key input plus one step. Another
 * limit, such as workers or machines, is one more entry in `getLineQuality`.
 */

type Companies = Readonly<Record<CompanyId, CompanyState>>

/** The level that comes out of a line. */
export function getLineQuality(companies: Companies, line: ProductLine): number {
  const inputs = getRecipe(line.goodId)
    .filter((input) => input.key)
    .map(({ goodId }) => getInputQuality(companies, line, goodId) + QUALITY_STEP)
  return Math.max(1, Math.min(line.aim ?? line.technology, line.technology, ...inputs))
}

/**
 * What a line gets of one input: the level of its fixed supplier, or the best that
 * anyone sells. An input that nobody makes sets no limit, so it is `Infinity`.
 */
export function getInputQuality(companies: Companies, line: ProductLine, goodId: GoodId): number {
  const supplier = companies[line.suppliers[goodId] ?? '']
  const own = supplier?.lines.filter((offer) => offer.goodId === goodId).map(({ quality }) => quality) ?? []
  if (own.length > 0) return Math.max(...own)
  return getBestOffers(companies).get(goodId) ?? Infinity
}

/**
 * Looks at every company once, however many lines ask. The list of companies is
 * replaced when one changes, never edited, so the result stays true for it.
 */
const bestOffers = new WeakMap<Companies, ReadonlyMap<GoodId, number>>()

function getBestOffers(companies: Companies): ReadonlyMap<GoodId, number> {
  const known = bestOffers.get(companies)
  if (known) return known
  const best = new Map<GoodId, number>()
  for (const { lines } of Object.values(companies)) {
    for (const line of lines) {
      best.set(line.goodId, Math.max(best.get(line.goodId) ?? 0, line.quality))
    }
  }
  bestOffers.set(companies, best)
  return best
}

/** The best level of a good on sale. 0 when nobody makes it. */
export const getBestLevel = (companies: Companies, goodId: GoodId): number =>
  getBestOffers(companies).get(goodId) ?? 0

/** The level of its key inputs that a product needs. Better ones work, but add nothing. */
export const getNeededLevel = (quality: number): number => Math.max(1, quality - QUALITY_STEP)

/**
 * Dollars per year that companies spend on a key input, by the level they can make
 * use of. Better parts than that bring them nothing, so without anyone who makes a
 * level 5 car, nobody asks for level 5 brakes. The first entry is level 1, and the
 * last one is the highest level that anyone wants.
 */
export const getQualityDemand = (companies: Companies, goodId: GoodId): readonly number[] =>
  getAllDemand(companies).get(goodId) ?? []

/** Like `bestOffers`: looks at every company once. */
const allDemand = new WeakMap<Companies, ReadonlyMap<GoodId, number[]>>()

function getAllDemand(companies: Companies): ReadonlyMap<GoodId, number[]> {
  const known = allDemand.get(companies)
  if (known) return known
  const goods = new Map<GoodId, number[]>()
  for (const { lines, revenueAnnual, netMargin } of Object.values(companies)) {
    for (const line of lines) {
      const level = getNeededLevel(line.quality)
      const costs = revenueAnnual * Math.max(0, 1 - netMargin) * line.share
      for (const input of getRecipe(line.goodId)) {
        if (!input.key) continue
        const demand = goods.get(input.goodId) ?? []
        while (demand.length < level) demand.push(0)
        demand[level - 1] = (demand[level - 1] ?? 0) + costs * input.share
        goods.set(input.goodId, demand)
      }
    }
  }
  allDemand.set(companies, goods)
  return goods
}

/**
 * Shares out what is on sale. Both lists start at level 1. Everyone takes the lowest
 * level that is good enough, and moves up when it is sold out, so a shortage of
 * level 3 brakes makes level 4 brakes wanted too. High needs go first, because
 * nothing lower can replace what they buy.
 */
export function shareOutSupply(
  needs: readonly number[],
  supply: readonly number[],
): { sold: number[]; /** Per level that was needed. */ unmet: number[] } {
  const left = [...supply]
  const unmet = [...needs]
  for (let need = needs.length - 1; need >= 0; need--) {
    for (let level = need; level < left.length; level++) {
      const amount = Math.min(unmet[need] ?? 0, left[level] ?? 0)
      unmet[need] = (unmet[need] ?? 0) - amount
      left[level] = (left[level] ?? 0) - amount
    }
  }
  return { sold: supply.map((amount, level) => amount - (left[level] ?? 0)), unmet }
}

// The market of a good ------------------------------------------------------------------

/** Average level of everything on sale. 1 for a good without any quality yet. */
export const getUsualLevel = (goods: GoodsState, goodId: GoodId): number =>
  goods[goodId]?.quality?.usual ?? 1

/** From -1, nobody takes this level, to 1, buyers wait for it. */
export const getPressure = (goods: GoodsState, goodId: GoodId, level: number): number =>
  goods[goodId]?.quality?.pressure[level - 1] ?? 0

/** What the shortage or surplus of a level adds to its price. 0.02 = 2% more. */
export const getLevelPremium = (goods: GoodsState, goodId: GoodId, level: number): number =>
  QUALITY_PRICE * (goods[goodId]?.quality?.margin ?? 0) * getPressure(goods, goodId, level)

/** How good a level looks to customers, as a log. The higher it is, the less one more adds. */
export const getAppeal = (level: number): number => Math.log(level + QUALITY_BASE)

/** What makes customers prefer a level over what is usual, as a log. */
export const getQualityStrength = (
  goods: GoodsState,
  { goodId, quality }: Pick<ProductLine, 'goodId' | 'quality'>,
): number =>
  QUALITY_STRENGTH * (getAppeal(quality) - getAppeal(getUsualLevel(goods, goodId))) +
  WANTED_STRENGTH * getPressure(goods, goodId, quality)
