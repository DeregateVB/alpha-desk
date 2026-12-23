import { QUALITY_STEP } from '../data/config'
import type { CompanyId, CompanyState, GoodId, ProductLine } from '../types/game'
import { getRecipe } from './goods'

/**
 * Quality levels of products. The lowest of these counts: what the company aims
 * for, what it knows how to make, and its worst key input plus one step. Another
 * limit, such as workers or machines, is one more entry in `getLineQuality`.
 */

type Companies = Readonly<Record<CompanyId, CompanyState>>

/** The level that comes out of a line. */
export function getLineQuality(companies: Companies, line: ProductLine): number {
  const inputs = getRecipe(line.goodId)
    .filter((input) => input.key)
    .map(({ goodId }) => getInputQuality(companies, line, goodId) + QUALITY_STEP)
  return Math.min(getOfferedLevel(line), ...inputs)
}

/**
 * What a seller has on offer. Its own inputs already limited its aim, and following
 * the whole chain here could go in circles.
 */
const getOfferedLevel = ({ quality, technology }: ProductLine): number =>
  Math.min(quality, technology)

/**
 * What a line gets of one input: the level of its fixed supplier, or the best that
 * anyone sells. An input that nobody makes sets no limit, so it is `Infinity`.
 */
export function getInputQuality(companies: Companies, line: ProductLine, goodId: GoodId): number {
  const supplier = companies[line.suppliers[goodId] ?? '']
  const own = supplier?.lines.filter((offer) => offer.goodId === goodId).map(getOfferedLevel) ?? []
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
      best.set(line.goodId, Math.max(best.get(line.goodId) ?? 0, getOfferedLevel(line)))
    }
  }
  bestOffers.set(companies, best)
  return best
}

/** Best level of an input that a line can make use of. Better ones work, but add nothing. */
const getUsefulLevel = (line: ProductLine): number =>
  Math.max(1, getOfferedLevel(line) - QUALITY_STEP)

/**
 * Dollars per year that companies spend on a key input, by the level they can make
 * use of. Better parts than that bring them nothing, so without anyone who makes a
 * level 5 car, nobody asks for level 5 brakes. The first entry is level 1, and the
 * last one is the highest level that anyone wants.
 */
export function getQualityDemand(companies: Companies, goodId: GoodId): number[] {
  const demand: number[] = []
  for (const { lines, revenueAnnual, netMargin } of Object.values(companies)) {
    for (const line of lines) {
      for (const input of getRecipe(line.goodId)) {
        if (input.goodId !== goodId || !input.key) continue
        const level = getUsefulLevel(line)
        const spending = revenueAnnual * Math.max(0, 1 - netMargin) * line.share * input.share
        while (demand.length < level) demand.push(0)
        demand[level - 1] = (demand[level - 1] ?? 0) + spending
      }
    }
  }
  return demand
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
