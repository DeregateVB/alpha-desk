import { TICKS_PER_DAY, WATCHLIST_DAYS, WATCHLIST_SIZE } from '../data/config'
import type { AssetDefinition, GameState, StaffMember } from '../types/game'
import { getMarket } from './listings'
import { hashText, nextUniform } from './rng'
import { covers } from './staffMember'
import { isOn } from './switches'

/**
 * Which assets a trader follows closely enough to buy. Nobody can follow a whole large
 * market, so more stocks mean more variety and never more profit for the same skill.
 * It follows from the person, the asset and the time, so nothing about it is saved.
 */
export function getWatchlist(state: GameState, { id, assignment }: StaffMember): AssetDefinition[] {
  const covered = getMarket(state).assets.filter(
    (def) => covers(assignment, def) && (def.kind === 'stock' || isOn('fund', def.id)),
  )
  if (covered.length <= WATCHLIST_SIZE) return covered
  const chance = WATCHLIST_SIZE / covered.length
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  return covered.filter((def) => {
    const key = hashText(`watch:${id}:${def.id}`)
    // Each asset is looked at anew on a day of its own, so the list changes bit by bit.
    const look = Math.floor((day + (key % WATCHLIST_DAYS)) / WATCHLIST_DAYS)
    return nextUniform((key + Math.imul(look, 0x9e3779b9)) >>> 0).value < chance
  })
}
