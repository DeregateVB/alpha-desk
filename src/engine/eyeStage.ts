import { EYE_SOURCES } from '../data/eyes'
import { SMALLEST_PICTURE, TICK_DT, TICKS_PER_DAY } from '../data/config'
import type { DeskTrade, EyeRecord, EyesState, GameState } from '../types/game'
import { isClientAccount } from './accounts'
import { getEyeCosts, getOwnedEye } from './eyes'

/** Notes what the pictures brought and cost, so that the player can see whether they are worth it. */

/** The part of a source in the idea behind a trade, from 0 to 1, by what the trader made of it. */
export function getPicturePart({ opened }: DeskTrade, sourceId: string): number {
  const read = opened?.read ?? {}
  const own = read[sourceId] ?? 0
  if (own < SMALLEST_PICTURE) return 0
  return own / Object.values(read).reduce((sum, move) => sum + Math.max(0, move), 0)
}

/** Once per market day: trades that ended since yesterday. */
export function noteEyes(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || Object.keys(state.eyes).length === 0) return state
  // The profit of a client is not that of the firm.
  const away = new Set(state.staff.filter(({ accountId }) => isClientAccount(accountId)).map(({ id }) => id))
  const ended = state.desk.trades.filter(
    ({ tick, actionType, traderId }) => tick > state.tick - TICKS_PER_DAY && actionType === 'sell' && !away.has(traderId),
  )
  const eyes: EyesState = { ...state.eyes }
  for (const { id } of EYE_SOURCES) {
    const eye = getOwnedEye(state, id)
    if (!eye) continue
    const record: EyeRecord = { ...eye.record, paid: eye.record.paid + (getEyeCosts(state, id) * TICKS_PER_DAY * TICK_DT) / 60 }
    for (const trade of ended) {
      const part = getPicturePart(trade, id)
      if (part === 0 || trade.profit === null) continue
      record.trades += 1
      record.good += trade.profit > 0 ? 1 : 0
      record.money += trade.profit * part
    }
    eyes[id] = { ...eye, record }
  }
  return { ...state, eyes }
}
