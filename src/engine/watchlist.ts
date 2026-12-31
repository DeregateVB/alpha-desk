import { AWAY_DAYS, AWAY_MOST, MAX_SKILL, PICTURE_WATCH, TICKS_PER_DAY, VERDICT_WATCH, WATCHLIST_DAYS } from '../data/config'
import { AWAY_WATCH, WATCH_BY_LEVEL, WATCHLIST_SIZE } from '../data/skillCurves'
import type { AssetDefinition, GameState, StaffMember } from '../types/game'
import { isClientAccount } from './accounts'
import { readCurve } from './curve'
import { getPictured } from './eyes'
import { getTipped } from './inquiries'
import { getMarket } from './listings'
import { getNature, getPersonModifiers } from './person'
import { hashText, nextUniform } from './rng'
import { covers, getEffectiveness } from './staffMember'
import { isFeatureOn, isOn } from './switches'
import { getInterest, hasInterests } from './tastes'

/** How many they can follow of a large market. */
export const getWatchlistSize = (trader: StaffMember): number =>
  readCurve(WATCHLIST_SIZE, getEffectiveness(trader) * MAX_SKILL) * readCurve(WATCH_BY_LEVEL, trader.level) * getPersonModifiers(trader).breadthMult

/** The most trades that somebody has outside their own field at a time. */
export const getMostAway = (trader: StaffMember): number =>
  Math.floor(AWAY_MOST.least + (AWAY_MOST.best - AWAY_MOST.least) * Math.min(1, getEffectiveness(trader)))

/**
 * Whether somebody looks outside their own industry or stock: once it has had nothing for them for a
 * while. A trade ends it, so they are soon back home. What a client asked for stays as it is.
 */
export function looksAway(state: GameState, { id, accountId, assignment }: StaffMember): boolean {
  const since = state.desk.quiet[id]
  return (
    since !== undefined &&
    assignment.scope !== 'macro' &&
    !isClientAccount(accountId) &&
    isFeatureOn('spillover') &&
    state.tick - since >= AWAY_DAYS * TICKS_PER_DAY
  )
}

/** Stocks that they follow then. A few of the whole market, others with time. */
function getAwayList(state: GameState, trader: StaffMember): AssetDefinition[] {
  if (!looksAway(state, trader)) return []
  const outside = getMarket(state).stocks.filter((def) => !covers(trader.assignment, def))
  const chance = readCurve(AWAY_WATCH, getEffectiveness(trader) * MAX_SKILL) / Math.max(1, outside.length)
  return outside.filter(createLot(state, `away:${trader.id}:`, () => chance))
}

/** Each asset is looked at anew on a day of its own, so a list changes bit by bit. */
function createLot(state: GameState, key: string, getChance: (def: AssetDefinition) => number): (def: AssetDefinition) => boolean {
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  const own = hashText(key)
  return (def) => {
    const hash = hashText(def.id, own)
    const look = Math.floor((day + (hash % WATCHLIST_DAYS)) / WATCHLIST_DAYS)
    return nextUniform((hash + Math.imul(look, 0x9e3779b9)) >>> 0).value < getChance(def)
  }
}

/**
 * Which assets a trader follows closely enough to buy. Nobody can follow a whole large
 * market, so more stocks mean more variety and never more profit for the same skill. Better traders
 * keep an eye on more of them.
 * Whoever has pictures of a company on the desk follows it more likely, or whoever hears from an analyst that good people run it.
 * Whoever likes companies of one size follows more of those.
 * It follows from the person, the asset and the time, so nothing about it is saved.
 */
export function getWatchlist(state: GameState, trader: StaffMember): AssetDefinition[] {
  const away = getAwayList(state, trader)
  return away.length > 0 ? [...getFieldList(state, trader), ...away] : getFieldList(state, trader)
}

function getFieldList(state: GameState, trader: StaffMember): AssetDefinition[] {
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
  const interests = hasInterests(nature) ? new Map(covered.map((def) => [def.id, getInterest(state, nature, def)])) : null
  const usual = interests ? [...interests.values()].reduce((sum, value) => sum + value, 0) / covered.length : 1
  return covered.filter(createLot(state, `watch:${id}:`, (def) =>
    chance * (isPictured(def) ? PICTURE_WATCH : 1) * (isTipped(def.id) ? VERDICT_WATCH : 1) * ((interests?.get(def.id) ?? 1) / usual)))
}
