import { CROWD_DOUBT, CROWDED_FROM, MOST_OF_FLOAT, PEER_DOUBT, PEER_PARTS } from '../data/config'
import type { AssetDefinition, AssetId, GameState, StaffMember, StockDefinition } from '../types/game'
import { getHeldShares, getFloat } from './supply'
import { getReport } from './investors'
import { getMarket } from './listings'
import { findMemory } from './memories'
import { getNature } from './person'
import { getEffectiveness } from './staffMember'
import { isFeatureOn } from './switches'
import { getTags } from './tags'

/**
 * How a stock looks next to its rivals, from what everybody can look up: what it costs for what it
 * earns, how it stands, and how its price went. It is only an impression. It moves what a trader
 * believes and never what a stock is worth, so it helps no more than the public numbers do.
 */

export interface PeerScore {
  /** From -1 for the worst of its industry to 1 for the best. */
  sector: number
  /** The same among all companies with one of its tags. */
  tag: number
}

const NO_SCORE: PeerScore = { sector: 0, tag: 0 }

const READERS: Readonly<Record<keyof typeof PEER_PARTS, (state: GameState, def: StockDefinition) => number>> = {
  // Compared with what is usual for the company itself, because some are always dearer than others.
  value: (state, def) => (getReport(state, def).profitAnnual / (def.company.revenueAnnual * def.company.netMargin)) * (def.basePrice / (state.assets[def.id]?.price ?? def.basePrice)),
  health: (state, def) => {
    const { reserves = 1, growthAnnual } = getReport(state, def)
    return reserves + growthAnnual
  },
  momentum: (state, def) => {
    const asset = state.assets[def.id]
    return asset ? asset.price / (asset.history[0] ?? asset.price) : 1
  },
}
const PARTS = Object.keys(PEER_PARTS) as (keyof typeof PEER_PARTS)[]

/** From -1 to 1 for each stock of a group, by how many of the others are worse. Alike ones share a place. */
function rank(ids: readonly number[], values: readonly number[], add: (id: number, place: number) => void): void {
  if (ids.length < 2) return
  const sorted = ids.toSorted((a, b) => (values[a] ?? 0) - (values[b] ?? 0))
  for (let from = 0; from < sorted.length; ) {
    let to = from
    while (to + 1 < sorted.length && values[sorted[to + 1] ?? 0] === values[sorted[from] ?? 0]) to++
    const place = (from + to) / (sorted.length - 1) - 1
    for (let i = from; i <= to; i++) add(sorted[i] ?? 0, place)
    from = to + 1
  }
}

function compareAll(state: GameState): ReadonlyMap<AssetId, PeerScore> {
  const { stocks } = getMarket(state)
  const [sectors, tags] = [new Map<string, number[]>(), new Map<string, number[]>()]
  const join = (groups: Map<string, number[]>, key: string, i: number) => {
    const group = groups.get(key)
    if (group) group.push(i)
    else groups.set(key, [i])
  }
  stocks.forEach((def, i) => {
    join(sectors, def.sector, i)
    for (const tag of getTags(def)) join(tags, tag, i)
  })
  const scores = stocks.map(() => ({ sector: 0, tag: 0 }))
  for (const part of PARTS) {
    const values = stocks.map((def) => READERS[part](state, def))
    const weight = PEER_PARTS[part]
    for (const group of sectors.values()) rank(group, values, (i, place) => void ((scores[i] ?? NO_SCORE).sector += weight * place))
    for (const group of tags.values()) {
      rank(group, values, (i, place) => {
        const def = stocks[i]
        if (def) (scores[i] ?? NO_SCORE).tag += (weight * place) / getTags(def).length
      })
    }
  }
  return new Map(stocks.map((def, i) => [def.id, scores[i] ?? NO_SCORE]))
}

/** Worked out once for each version of the prices, which are replaced and never edited. */
const known = new WeakMap<GameState['assets'], { reports: GameState['reports']; listings: GameState['listings']; scores: ReadonlyMap<AssetId, PeerScore> }>()

export function getPeerScore(state: GameState, { id }: Pick<AssetDefinition, 'id'>): PeerScore {
  const { assets, reports, listings } = state
  let last = known.get(assets)
  if (last?.reports !== reports || last.listings !== listings) {
    last = { reports, listings, scores: compareAll(state) }
    known.set(assets, last)
  }
  return last.scores.get(id) ?? NO_SCORE
}

/**
 * What a trader makes of it, from -1 to 1. Beginners hardly compare. Whoever has a field of their
 * own learns to compare the right companies with each other, and not just any of the industry.
 */
export function getPeerView(state: GameState, trader: StaffMember, def: AssetDefinition): number {
  if (def.kind !== 'stock' || !isFeatureOn('peers')) return 0
  // Whoever has to win back what a stock took from them does not look at others.
  if ((getNature(trader).comeback ?? 0) > 0 && (findMemory(state, trader.id, def.id)?.gain ?? 0) < 0) return 0
  const skill = Math.min(1, getEffectiveness(trader))
  const sharpness = trader.assignment.scope === 'macro' ? 0 : skill
  const { sector, tag } = getPeerScore(state, def)
  return skill * (sector * (1 - sharpness) + tag * sharpness)
}

/** Above 0 speaks against it. */
export const getPeerDoubt = (state: GameState, trader: StaffMember, def: AssetDefinition): number => -PEER_DOUBT * getPeerView(state, trader, def)

/** Part of the tradable shares that the firm and its rivals hold together. The desk of a rival is in the list itself. */
export function getCrowdedShare(state: GameState, def: AssetDefinition): number {
  if (def.kind !== 'stock') return 0
  const own = state.staff[0]?.id
  let held = getHeldShares(state, def.id)
  for (const { firm } of state.rivals.list) {
    if (own === undefined || firm.staff[0]?.id !== own) held += getHeldShares(firm, def.id)
  }
  return held / getFloat(def)
}

/** Getting out of a stock is hard if everybody wants to leave at once. A doubt that grows, and never a ban. */
export function getCrowdDoubt(state: GameState, def: AssetDefinition): number {
  if (!isFeatureOn('crowding')) return 0
  const over = getCrowdedShare(state, def) - CROWDED_FROM
  return over <= 0 ? 0 : CROWD_DOUBT * Math.min(1, over / (MOST_OF_FLOAT - CROWDED_FROM))
}
