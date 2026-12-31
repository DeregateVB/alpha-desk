import { getUnlocked } from './mastery'
import { AWAY_DAYS, AWAY_MOST, AWAY_NEAR, CLOSE_LOOKS, MAX_SKILL, PICTURE_WATCH, TICKS_PER_DAY, VERDICT_WATCH, WATCHLIST_DAYS } from '../data/config'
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
import { getSpilloverScope } from './tags'
import { getInterest, hasInterests } from './tastes'

/** How many they can follow of a large market. */
export const getWatchlistSize = (trader: StaffMember): number =>
  readCurve(WATCHLIST_SIZE, getEffectiveness(trader) * MAX_SKILL) * readCurve(WATCH_BY_LEVEL, trader.level) * getPersonModifiers(trader).breadthMult + getUnlocked(trader.role, trader.level, 'watchSlots')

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

/** Companies that have something in common with their field come to mind first, then funds, then all others. */
function getNearness(state: GameState, { assignment }: StaffMember, def: AssetDefinition): number {
  const scope = getSpilloverScope(state, assignment, def)
  return scope === 'market' ? 1 : AWAY_NEAR[scope]
}

/** Stocks that they follow then. A few of the whole market, others with time. */
function getAwayList(state: GameState, trader: StaffMember): AssetDefinition[] {
  if (!looksAway(state, trader)) return []
  const isNearFirst = isFeatureOn('neighbours')
  const outside = (isNearFirst ? getMarket(state).assets : getMarket(state).stocks).filter(
    (def) => !covers(trader.assignment, def) && (def.kind === 'stock' || isOn('fund', def.id)),
  )
  const size = readCurve(AWAY_WATCH, getEffectiveness(trader) * MAX_SKILL) + getUnlocked(trader.role, trader.level, 'abroadStocks')
  if (!isNearFirst) return outside.filter(createLot(state, `away:${trader.id}:`, () => size / Math.max(1, outside.length)))
  // What is near says which ones they see, and never how many.
  const near = new Map(outside.map((def) => [def.id, getNearness(state, trader, def)]))
  const total = [...near.values()].reduce((sum, value) => sum + value, 0)
  return outside.filter(createLot(state, `away:${trader.id}:`, ({ id }) => (size * (near.get(id) ?? 0)) / Math.max(1, total)))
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

/** How many stocks somebody can really look at on one day. */
export const getCloseLooks = (trader: StaffMember): number => {
  const { breadthMult, channelMult } = getPersonModifiers(trader)
  return Math.max(1, Math.round(CLOSE_LOOKS * breadthMult * channelMult))
}

/**
 * The part of the watchlist that is on their screens today. A long list takes turns, so every stock
 * on it is seen within a few days, and not all people look at the same ones on the same day.
 */
export function getTodaysList(state: GameState, trader: StaffMember, list: readonly AssetDefinition[]): readonly AssetDefinition[] {
  const most = getCloseLooks(trader)
  if (list.length <= most || !isFeatureOn('watchTurns')) return list
  const turns = Math.ceil(list.length / most)
  const turn = Math.floor(state.tick / TICKS_PER_DAY) % turns
  const own = hashText(`turn:${trader.id}:`)
  return list.filter(({ id }) => hashText(id, own) % turns === turn)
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
