import { HOME_NEWS } from '../data/config'
import { HOME_REGIONS } from '../data/homeRegions'
import type { AssetId, EventTarget, GameState, StaffMember, StockDefinition } from '../types/game'
import { getMarket } from './listings'
import { hashText } from './rng'
import { isFeatureOn } from './switches'

/**
 * Where companies and people come from. It follows from their id, so nothing is saved and an old
 * save has it too. Analysts know people in their own city, and hear news of its companies sooner.
 */

type HomeRegion = (typeof HOME_REGIONS)[number]

const pickHome = (key: string): HomeRegion => HOME_REGIONS[hashText(key) % HOME_REGIONS.length] ?? HOME_REGIONS[0]

export const getCompanyHome = ({ id, hqRegion }: Pick<StockDefinition, 'id' | 'hqRegion'>): HomeRegion =>
  HOME_REGIONS.find((region) => region.id === hqRegion) ?? pickHome(`home:${id}`)

export const getPersonHome = ({ id }: Pick<StaffMember, 'id'>): HomeRegion => pickHome(`from:${id}`)

/** How much more likely somebody hears news of a company early. 1 for news about more than one company. */
export function getHomeEdge(state: GameState, person: Pick<StaffMember, 'id'>, target: EventTarget): number {
  if (target.reach !== 'company' || !isFeatureOn('homeCities')) return 1
  return isFromHome(state, person, target.assetId) ? HOME_NEWS.home : HOME_NEWS.away
}

function isFromHome(state: GameState, person: Pick<StaffMember, 'id'>, assetId: AssetId): boolean {
  const def = getMarket(state).byId.get(assetId)
  return def?.kind === 'stock' && getCompanyHome(def).id === getPersonHome(person).id
}
