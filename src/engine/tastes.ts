import { COMMODITIES } from '../data/commodities'
import { CAP_TIERS, INCOME_FULL, TASTE_WATCH, TREND_FULL } from '../data/config'
import type { AssetDefinition, AssetId, GameState } from '../types/game'
import type { LeaningId, Leanings } from './decision'
import { getMarket } from './listings'
import { rememberWhile } from './remember'

/**
 * What a stock is like, for people with a taste. A taste is a leaning like any other: it pulls at
 * a choice and decides whom someone follows, but nobody is ever kept from anything. Another taste
 * is one more word in `LeaningId` with its entry here.
 */

const KINDS = ['small', 'middle', 'big', 'funds'] as const satisfies readonly LeaningId[]

/** From 0 for the smallest company on the market to 1 for the largest. */
const getSizeRanks = rememberWhile((state: GameState): ReadonlyMap<AssetId, number> => {
  const sizes = getMarket(state).stocks.map((def): [AssetId, number] => [
    def.id,
    (state.assets[def.id]?.price ?? def.basePrice) * def.company.sharesOutstanding,
  ])
  sizes.sort(([, a], [, b]) => a - b)
  return new Map(sizes.map(([id], i) => [id, sizes.length > 1 ? i / (sizes.length - 1) : 0.5]))
})

export type CapTier = 'micro' | 'mid' | 'mega'

/** Which group of companies it belongs to by its worth today. Null for a fund. */
export function getCapTier(state: GameState, id: AssetId): CapTier | null {
  const rank = getSizeRanks(state).get(id)
  if (rank === undefined) return null
  return rank < CAP_TIERS.micro ? 'micro' : rank < CAP_TIERS.mid ? 'mid' : 'mega'
}

/** How small, middling or big a company is, each from 0 to 1, or that it is a fund. */
export function getSizeLeans(state: GameState, { id }: Pick<AssetDefinition, 'id'>): Leanings {
  const rank = getSizeRanks(state).get(id)
  if (rank === undefined) return { funds: 1 }
  const side = 2 * rank - 1
  return { small: Math.max(0, -side), middle: 1 - Math.abs(side), big: Math.max(0, side) }
}

/** How much a price has risen or fallen lately, each from 0 to 1. `move` is that of `getHype`. */
const getTrendLeans = (move: number): Leanings => ({
  rising: Math.min(1, Math.max(0, move / TREND_FULL)),
  fallen: Math.min(1, Math.max(0, -move / TREND_FULL)),
})

/** How much of its price a stock pays out, from 0 to 1. */
export const getIncomeLean = ({ dividendYieldAnnual }: Pick<AssetDefinition, 'dividendYieldAnnual'>): number =>
  Math.min(1, Math.max(0, dividendYieldAnnual / INCOME_FULL))

const GOODS_FUNDS: ReadonlySet<string> = new Set(COMMODITIES.map(({ fundId }) => fundId))
const GOODS_SECTORS: ReadonlySet<string> = new Set(COMMODITIES.map(({ sector }) => sector))

/** 1 for the fund of a raw material, half of it for the companies that dig it up or grow it. */
function getGoodsLean(state: GameState, { id }: Pick<AssetDefinition, 'id'>): number {
  if (GOODS_FUNDS.has(id)) return 1
  const def = getMarket(state).byId.get(id)
  return def?.kind === 'stock' && GOODS_SECTORS.has(def.sector) ? 0.5 : 0
}

/** The leans of one stock, for somebody with a taste. Nobody else needs them, and there are many stocks. */
export function getTasteLeans(state: GameState, leanings: Leanings, def: Pick<AssetDefinition, 'id' | 'dividendYieldAnnual'>, move: number): Leanings {
  return {
    ...(leanings.rising || leanings.fallen ? getTrendLeans(move) : {}),
    ...(leanings.income ? { income: getIncomeLean(def) } : {}),
    ...(leanings.goods ? { goods: getGoodsLean(state, def) } : {}),
    ...(likesSizes(leanings) ? getSizeLeans(state, def) : {}),
  }
}

export const likesSizes = (leanings: Leanings): boolean => KINDS.some((id) => leanings[id])

/** Whether it matters to them which stocks they follow. */
export const hasInterests = (leanings: Leanings): boolean => likesSizes(leanings) || !!leanings.income || !!leanings.goods

/** How much sooner somebody gets to know a company that they like. 1 without a taste. */
export function getInterest(state: GameState, leanings: Leanings, def: Pick<AssetDefinition, 'id' | 'dividendYieldAnnual'>): number {
  const leans = getSizeLeans(state, def)
  return TASTE_WATCH ** KINDS.reduce((sum, id) => sum + (leanings[id] ?? 0) * (leans[id] ?? 0), (leanings.income ?? 0) * getIncomeLean(def) + (leanings.goods ? leanings.goods * getGoodsLean(state, def) : 0))
}
