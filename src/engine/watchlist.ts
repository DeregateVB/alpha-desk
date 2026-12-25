import { MAX_SKILL, PICTURE_WATCH, TICKS_PER_DAY, VERDICT_WATCH, WATCHLIST_DAYS } from '../data/config'
import { WATCHLIST_SIZE } from '../data/skillCurves'
import type { AssetDefinition, GameState, StaffMember } from '../types/game'
import { readCurve } from './curve'
import { getPictured } from './eyes'
import { getTipped } from './inquiries'
import { getMarket } from './listings'
import { getNature } from './person'
import { hashText, nextUniform } from './rng'
import { covers, getEffectiveness } from './staffMember'
import { isOn } from './switches'
import { getInterest, likesSizes } from './tastes'

/** How many they can follow of a large market. */
export const getWatchlistSize = (trader: StaffMember): number =>
  readCurve(WATCHLIST_SIZE, getEffectiveness(trader) * MAX_SKILL)

/**
 * Which assets a trader follows closely enough to buy. Nobody can follow a whole large
 * market, so more stocks mean more variety and never more profit for the same skill. Better traders
 * keep an eye on more of them.
 * Whoever has pictures of a company on the desk follows it more likely, or whoever hears from an analyst that good people run it.
 * Whoever likes companies of one size follows more of those.
 * It follows from the person, the asset and the time, so nothing about it is saved.
 */
export function getWatchlist(state: GameState, trader: StaffMember): AssetDefinition[] {
  const { id, assignment } = trader
  const size = getWatchlistSize(trader)
  const covered = getMarket(state).assets.filter(
    (def) => covers(assignment, def) && (def.kind === 'stock' || isOn('fund', def.id)),
  )
  if (covered.length <= size) return covered
  const chance = size / covered.length
  const isPictured = getPictured(state)
  const isTipped = getTipped(state, trader.accountId)
  // A taste says which ones they follow, and never how many.
  const nature = getNature(trader)
  const interests = likesSizes(nature) ? new Map(covered.map((def) => [def.id, getInterest(state, nature, def)])) : null
  const usual = interests ? [...interests.values()].reduce((sum, value) => sum + value, 0) / covered.length : 1
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  const own = hashText(`watch:${id}:`)
  return covered.filter((def) => {
    const key = hashText(def.id, own)
    // Each asset is looked at anew on a day of its own, so the list changes bit by bit.
    const look = Math.floor((day + (key % WATCHLIST_DAYS)) / WATCHLIST_DAYS)
    return nextUniform((key + Math.imul(look, 0x9e3779b9)) >>> 0).value < chance * (isPictured(def) ? PICTURE_WATCH : 1) * (isTipped(def.id) ? VERDICT_WATCH : 1) * ((interests?.get(def.id) ?? 1) / usual)
  })
}
