import {
  DOUBT_AFTER_NO,
  DOUBT_TO_BUY,
  DOUBT_TO_SELL,
  MAX_SKILL,
  NEWS_MOVE,
  QUIET_DAYS,
  SECOND_THOUGHT_DAYS,
  TICKS_PER_DAY,
  TURNED_DOWN_DAYS,
} from '../data/config'
import type { AssetDefinition, DeskPosition, DeskState, GameState, LastWord, StaffMember } from '../types/game'
import { getEventMoveSince } from './events'
import { getDrive } from './lifeGoals'
import { getSelfKnowledge } from './opinions'
import { isFeatureOn } from './switches'

/**
 * Second thoughts. Whoever has just bought something does not sell it a moment later, and
 * whoever has just sold it does not want it straight back, unless something new has happened.
 * It is a doubt and never a ban: it makes the trade look a little worse to them, so a clear
 * advantage still wins, and a hasty person hardly hesitates. What a trade is really worth
 * stays as it is.
 *
 * The same goes for what somebody has just studied and left. And whoever finds no trade for a
 * long time settles for less in the end, so that nobody stands still for good.
 */

/** From 0 to 1: how much is new since then. A report, news, or a clear move of the price. */
function getNews(state: GameState, def: AssetDefinition, { tick, price }: LastWord): number {
  if ((state.reports[def.id]?.tick ?? 0) > tick) return 1
  const move = Math.abs(Math.log((state.assets[def.id]?.price ?? price) / price))
  const news = def.kind === 'stock' ? Math.abs(getEventMoveSince(state, tick)(def)) : 0
  return Math.min(1, (move + news) / NEWS_MOVE)
}

/** From 0 to 1: how much what they last said still holds. */
function getHold(state: GameState, def: AssetDefinition, last: LastWord | undefined, days: number): number {
  if (!last || !(last.price > 0)) return 0
  const fresh = 1 - (state.tick - last.tick) / TICKS_PER_DAY / days
  return fresh <= 0 ? 0 : fresh * (1 - getNews(state, def, last))
}

/** From 0.5 to 1. Whoever controls risk well knows how often they are wrong. */
const getSense = (trader: StaffMember): number => 0.5 + 0.5 * Math.min(1, getSelfKnowledge(trader) / MAX_SKILL)

/** From 0 to 1: how much they hesitate to take back what they did. */
function getDoubt(state: GameState, trader: StaffMember, def: AssetDefinition, last: LastWord | undefined): number {
  const hold = getHold(state, def, last, SECOND_THOUGHT_DAYS)
  // Patient people doubt more and hasty ones less.
  return hold === 0 ? 0 : hold * (1 + (getDrive(state, trader).hold ?? 0)) * getSense(trader)
}

/** The part of the price that a sale has to bring on top, in their eyes. */
export const getDoubtToSell = (state: GameState, trader: StaffMember, def: AssetDefinition, { openedTick, costBasis, shares }: DeskPosition): number =>
  DOUBT_TO_SELL * getDoubt(state, trader, def, { tick: openedTick, price: costBasis / shares })

/** The same for buying back. */
export const getDoubtToBuy = (state: GameState, trader: StaffMember, def: AssetDefinition): number =>
  DOUBT_TO_BUY * getDoubt(state, trader, def, state.desk.sold[trader.id]?.[def.id])

/**
 * How much worse something looks at first sight that they have just studied and left. It only keeps
 * them from picking it again: once they do study it, they judge it as it is. Hasty people do not
 * doubt less here, because they are the ones who would come back to it all day.
 */
export const getDoubtToStudy = (state: GameState, trader: StaffMember, def: AssetDefinition): number =>
  isFeatureOn('turnedDown') ? DOUBT_AFTER_NO * getHold(state, def, state.desk.turnedDown[trader.id]?.[def.id], TURNED_DOWN_DAYS) * getSense(trader) : 0

/** Adds a word about an asset, and forgets those that are too old to matter. */
function say(state: GameState, words: DeskState['sold'], traderId: string, assetId: string, days: number): DeskState['sold'] {
  const oldest = state.tick - days * TICKS_PER_DAY
  const recent = Object.entries(words[traderId] ?? {}).filter(([, { tick }]) => tick > oldest)
  return { ...words, [traderId]: { ...Object.fromEntries(recent), [assetId]: { tick: state.tick, price: state.assets[assetId]?.price ?? 0 } } }
}

export const noteSale = (state: GameState, traderId: string, assetId: string): GameState => ({
  ...state,
  desk: { ...state.desk, sold: say(state, state.desk.sold, traderId, assetId, SECOND_THOUGHT_DAYS) },
})

/** Remembers a purchase that they thought through and left. */
export const noteTurnedDown = (state: GameState, traderId: string, assetId: string): GameState =>
  isFeatureOn('turnedDown')
    ? { ...state, desk: { ...state.desk, turnedDown: say(state, state.desk.turnedDown, traderId, assetId, TURNED_DOWN_DAYS) } }
    : state

/** Remembers since when somebody has looked for a trade in vain. A trade ends it. */
export function noteQuiet(state: GameState, traderId: string, hasTraded: boolean): GameState {
  const { [traderId]: since, ...quiet } = state.desk.quiet
  if (hasTraded) return since === undefined ? state : { ...state, desk: { ...state.desk, quiet } }
  return since === undefined ? { ...state, desk: { ...state.desk, quiet: { ...quiet, [traderId]: state.tick } } } : state
}

/**
 * From 0 to 1: how ready they are to settle for a smaller and less perfect trade. It grows with
 * the time without any trade and with the part of their money that lies idle, so doubts and
 * caution can slow somebody down but never stop them for good.
 */
export function getRestless(state: GameState, traderId: string, idleShare: number): number {
  const since = state.desk.quiet[traderId]
  if (since === undefined || !isFeatureOn('turnedDown')) return 0
  const days = (state.tick - since) / TICKS_PER_DAY
  const waited = Math.min(1, Math.max(0, (days - QUIET_DAYS.from) / (QUIET_DAYS.full - QUIET_DAYS.from)))
  return waited * Math.min(1, Math.max(0, idleShare))
}
