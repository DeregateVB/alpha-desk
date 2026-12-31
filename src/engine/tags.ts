import { TAGS_BY_ID } from '../data/tags'
import type { AssetDefinition, AssetId, GameState, StaffAssignment, StockDefinition } from '../types/game'
import { getMarket } from './listings'
import { rememberWhile } from './remember'

/** What companies of different industries have in common. The tags themselves are in `data/tags.ts`. */

const NONE: readonly string[] = []

export const getTags = (def: AssetDefinition): readonly string[] => (def.kind === 'stock' ? (def.tags ?? NONE) : NONE)

export const getTagNames = (def: AssetDefinition): string[] => getTags(def).flatMap((id) => TAGS_BY_ID.get(id)?.name ?? [])

export const sharesTag = (a: AssetDefinition, tags: ReadonlySet<string>): boolean => getTags(a).some((tag) => tags.has(tag))

/** Tags that an industry stands for: those that a good part of its stocks have. */
const TYPICAL = 0.2

const getSectorTags = rememberWhile((listings: GameState['listings']): ReadonlyMap<string, ReadonlySet<string>> => {
  const counts = new Map<string, Map<string, number>>()
  const sizes = new Map<string, number>()
  for (const def of getMarket({ listings }).stocks) {
    sizes.set(def.sector, (sizes.get(def.sector) ?? 0) + 1)
    const own = counts.get(def.sector) ?? new Map<string, number>()
    for (const tag of getTags(def)) own.set(tag, (own.get(tag) ?? 0) + 1)
    counts.set(def.sector, own)
  }
  return new Map([...counts].map(([sector, own]) => [sector, new Set([...own].filter(([, count]) => count >= TYPICAL * (sizes.get(sector) ?? 0)).map(([tag]) => tag))]))
})

const NO_TAGS: ReadonlySet<string> = new Set()

/** What somebody's own field is about. Nothing for somebody who watches the whole market. */
export function getFieldTags(state: Pick<GameState, 'listings'>, assignment: StaffAssignment): ReadonlySet<string> {
  if (assignment.scope === 'sector') return getSectorTags(state.listings).get(assignment.sector) ?? NO_TAGS
  if (assignment.scope !== 'ticker') return NO_TAGS
  const def = getMarket(state).byId.get(assignment.assetId)
  return def ? new Set(getTags(def)) : NO_TAGS
}

/** How far from home a purchase outside somebody's field is. */
export type SpilloverScope = 'tag' | 'sector' | 'fund' | 'market'

export function getSpilloverScope(state: Pick<GameState, 'listings'>, assignment: StaffAssignment, def: AssetDefinition): SpilloverScope {
  if (def.kind === 'etf') return 'fund'
  if (sharesTag(def, getFieldTags(state, assignment))) return 'tag'
  return assignment.scope === 'ticker' && getSectorOf(state, assignment.assetId) === def.sector ? 'sector' : 'market'
}

const getSectorOf = (state: Pick<GameState, 'listings'>, id: AssetId): StockDefinition['sector'] | undefined => getMarket(state).byId.get(id)?.sector
