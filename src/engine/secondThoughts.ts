import { DOUBT_TO_BUY, DOUBT_TO_SELL, MAX_SKILL, NEWS_MOVE, SECOND_THOUGHT_DAYS, TICKS_PER_DAY } from '../data/config'
import type { AssetDefinition, DeskPosition, GameState, StaffMember } from '../types/game'
import { getEventMoveSince } from './events'
import { getDrive } from './lifeGoals'
import { getSelfKnowledge } from './opinions'

/**
 * Second thoughts. Whoever has just bought something does not sell it a moment later, and
 * whoever has just sold it does not want it straight back, unless something new has happened.
 * It is a doubt and never a ban: it makes the trade look a little worse to them, so a clear
 * advantage still wins, and a hasty person hardly hesitates. What a trade is really worth
 * stays as it is.
 */

/** When they last made up their mind about something, and at which price. */
interface LastWord {
  tick: number
  price: number
}

/** From 0 to 1: how much is new since then. A report, news, or a clear move of the price. */
function getNews(state: GameState, def: AssetDefinition, { tick, price }: LastWord): number {
  if ((state.reports[def.id]?.tick ?? 0) > tick) return 1
  const move = Math.abs(Math.log((state.assets[def.id]?.price ?? price) / price))
  const news = def.kind === 'stock' ? Math.abs(getEventMoveSince(state, tick)(def)) : 0
  return Math.min(1, (move + news) / NEWS_MOVE)
}

/** From 0 to 1: how much they hesitate to take back what they did. */
function getDoubt(state: GameState, trader: StaffMember, def: AssetDefinition, last: LastWord | undefined): number {
  if (!last || !(last.price > 0)) return 0
  const fresh = 1 - (state.tick - last.tick) / TICKS_PER_DAY / SECOND_THOUGHT_DAYS
  if (fresh <= 0) return 0
  // Patient people doubt more and hasty ones less. Whoever controls risk well knows how often they are wrong.
  const patience = 1 + (getDrive(state, trader).hold ?? 0)
  const sense = 0.5 + (0.5 * getSelfKnowledge(trader)) / MAX_SKILL
  return fresh * (1 - getNews(state, def, last)) * patience * sense
}

/** The part of the price that a sale has to bring on top, in their eyes. */
export const getDoubtToSell = (state: GameState, trader: StaffMember, def: AssetDefinition, { openedTick, costBasis, shares }: DeskPosition): number =>
  DOUBT_TO_SELL * getDoubt(state, trader, def, { tick: openedTick, price: costBasis / shares })

/** The same for buying back. */
export const getDoubtToBuy = (state: GameState, trader: StaffMember, def: AssetDefinition): number =>
  DOUBT_TO_BUY * getDoubt(state, trader, def, state.desk.sold[trader.id]?.[def.id])

/** Remembers a sale, and forgets those that are too old to matter. */
export function noteSale(state: GameState, traderId: string, assetId: string): GameState {
  const oldest = state.tick - SECOND_THOUGHT_DAYS * TICKS_PER_DAY
  const recent = Object.entries(state.desk.sold[traderId] ?? {}).filter(([, { tick }]) => tick > oldest)
  const own = { ...Object.fromEntries(recent), [assetId]: { tick: state.tick, price: state.assets[assetId]?.price ?? 0 } }
  return { ...state, desk: { ...state.desk, sold: { ...state.desk.sold, [traderId]: own } } }
}
