import type { AssetId, GameState } from '../types/game'
import { getMarket } from './listings'
import type { MoveCause } from './market'

/** What moved prices lately. A fund moves with its stocks, so its causes are theirs. */

/** How each cause of a price move is called. A cause without a name is not shown. */
const MOVE_LABELS: Record<MoveCause, string> = {
  earnings: 'Company results',
  market: 'Whole market',
  sector: 'Sector',
  chance: 'Ordinary trading',
  orders: 'Orders by trading firms',
  regime: 'Market mood',
  events: 'News',
  merger: 'A company wants to buy it',
  guidance: 'A lowered outlook',
  squeeze: 'A squeeze on those who borrowed it',
  commodities: 'The price of oil',
}
/** Smaller moves are not worth a line. */
const MIN_SHOWN_MOVE = 0.01

export interface PriceReason {
  cause: MoveCause
  label: string
  /** 0.05 = it lifted the price by about 5%. */
  change: number
}

export const getMoveLabel = (cause: string): string | undefined =>
  Object.entries(MOVE_LABELS).find(([id]) => id === cause)?.[1]

/** The stocks of a fund with the part of its money that is in each now. Adds up to 1. */
export function getFundParts(state: GameState, fundId: AssetId): { assetId: AssetId; share: number }[] {
  const { byId } = getMarket(state)
  const fund = byId.get(fundId)
  if (fund?.kind !== 'etf') return []
  const sizes = fund.constituents.flatMap(({ assetId, weight }) => {
    const def = byId.get(assetId)
    return def ? [{ assetId, size: (weight * (state.assets[assetId]?.price ?? 0)) / def.basePrice }] : []
  })
  const total = sizes.reduce((sum, { size }) => sum + size, 0)
  return total > 0 ? sizes.map(({ assetId, size }) => ({ assetId, share: size / total })) : []
}

function getMoves(state: GameState, assetId: AssetId): Readonly<Record<string, number>> {
  const def = getMarket(state).byId.get(assetId)
  if (def?.kind !== 'etf') return state.assets[assetId]?.moves ?? {}
  const moves: Record<string, number> = {}
  for (const { assetId: stockId, share } of getFundParts(state, assetId)) {
    for (const [cause, move] of Object.entries(state.assets[stockId]?.moves ?? {})) {
      moves[cause] = (moves[cause] ?? 0) + (def.inverse ? -share : share) * move
    }
  }
  return moves
}

/** What moved a price lately, the biggest cause first. */
export function getPriceReasons(state: GameState, assetId: AssetId): PriceReason[] {
  const moves = getMoves(state, assetId)
  return (Object.entries(MOVE_LABELS) as [MoveCause, string][])
    .map(([cause, label]) => ({ cause, label, change: Math.expm1(moves[cause] ?? 0) }))
    .filter(({ change }) => Math.abs(change) >= MIN_SHOWN_MOVE)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
}

/** Causes that come without a warning. The others go on for a long time, so they explain no single trade. */
const SURPRISES: readonly MoveCause[] = ['market', 'sector', 'chance', 'events', 'merger']

/** What pushed a price up (`sign` 1) or down (-1) most lately, without anyone planning for it. */
export const getSurprise = (state: GameState, assetId: AssetId, sign: number): MoveCause | undefined =>
  getPriceReasons(state, assetId).find(({ cause, change }) => SURPRISES.includes(cause) && change * sign > 0)?.cause
