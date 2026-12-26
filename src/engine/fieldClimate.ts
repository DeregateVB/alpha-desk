import { CLIMATE_CONTACTS, CLIMATE_FULL } from '../data/config'
import type { GameState } from '../types/game'
import { getMarket } from './listings'
import type { MoveCause } from './market'
import { rememberWhile } from './remember'
import { isFeatureOn } from './switches'

/**
 * How well an industry is doing next to the others, from -1 to 1. It follows from what moved the
 * prices of its companies lately, without what moved the whole market. Whoever knows an industry
 * depends on it: people there have something to offer in good times, and worries of their own in bad ones.
 */

/** What says nothing about the industry itself. */
const OTHER_CAUSES: readonly string[] = ['market', 'orders'] satisfies MoveCause[]

const getClimates = rememberWhile((state: GameState): ReadonlyMap<string, number> => {
  const sums = new Map<string, { sum: number; count: number }>()
  for (const { id, sector } of getMarket(state).stocks) {
    let own = 0
    for (const [cause, move] of Object.entries(state.assets[id]?.moves ?? {})) if (!OTHER_CAUSES.includes(cause)) own += move
    const { sum, count } = sums.get(sector) ?? { sum: 0, count: 0 }
    sums.set(sector, { sum: sum + own, count: count + 1 })
  }
  const averages = [...sums].map(([sector, { sum, count }]) => [sector, sum / count] as const)
  const usual = averages.reduce((all, [, average]) => all + average, 0) / Math.max(1, averages.length)
  return new Map(averages.map(([sector, average]) => [sector, Math.min(1, Math.max(-1, (average - usual) / CLIMATE_FULL))]))
})

export const getClimate = (state: GameState, sector: string): number =>
  isFeatureOn('industryExperts') ? (getClimates(state).get(sector) ?? 0) : 0

/** How often contacts in a field have something to sell, next to usual times. */
export const getContactClimate = (state: GameState, sector: string): number => 1 + CLIMATE_CONTACTS * getClimate(state, sector)
