import { REGION_ROOM_LOANS } from '../data/config'
import { roundUpNice } from '../data/money'
import type { FactorySite, FactoryState } from '../types/game'
import { countAllLines, getIndustry, getSiteBranch } from './factory'
import { getRegion } from './regions'
import { isFeatureOn } from './switches'

/**
 * What the next lines cost. The first ones in a region find power, space and hands easily. After
 * that each further one costs more, so a company grows by the same amount in a time instead of
 * doubling again and again, and another region becomes a real choice.
 */

/** What all lines in the region of a site cost at the usual price, as a number of founding loans. */
function getRegionLoans(factory: FactoryState, site: FactorySite): number {
  const region = getRegion(site)
  const worth = factory.sites
    .filter((other) => getRegion(other) === region)
    .reduce((sum, other) => sum + countAllLines(other) * getSiteBranch(factory, other).line.cost, 0)
  return worth / getIndustry(factory).foundingLoan
}

/** The price of each of the next lines, one after the other. */
function* getNextPrices(factory: FactoryState, site: FactorySite): Generator<number, never> {
  const { cost } = getSiteBranch(factory, site).line
  const { foundingLoan } = getIndustry(factory)
  const loans = getRegionLoans(factory, site)
  for (let more = 1; ; more++) {
    const full = isFeatureOn('regionRoom') ? (loans + (more * cost) / foundingLoan) / REGION_ROOM_LOANS : 1
    yield full > 1 ? roundUpNice(cost * full) : cost
  }
}

/** What this many more lines cost together. */
export function getLinesCost(factory: FactoryState, site: FactorySite, count: number): number {
  let sum = 0
  const prices = getNextPrices(factory, site)
  for (let i = 0; i < count; i++) sum += prices.next().value
  return sum
}

/** How many more lines this money pays for, up to `most`. */
export function countAffordableLines(factory: FactoryState, site: FactorySite, money: number, most: number): number {
  let count = 0
  let left = money
  const prices = getNextPrices(factory, site)
  while (count < most) {
    left -= prices.next().value
    if (left < 0) break
    count++
  }
  return count
}
