import type { AfkState, BriefingState, GameState } from '../../types/game'
import { createBriefing } from '../briefing'
import { isRecord, toNumber, toRecord } from './raw'

/** What belongs to the player being here or not. */

/** A save without a briefing starts one now, so that it does not compare with nothing. */
export function hydrateBriefing(raw: unknown, state: Omit<GameState, 'briefing'>): BriefingState {
  const { isOpen, look } = toRecord(raw)
  if (!isRecord(look)) return createBriefing(state)
  const toNumbers = (value: unknown): Record<string, number> =>
    Object.fromEntries(
      Object.entries(toRecord(value)).filter(
        (entry): entry is [string, number] => Number.isFinite(entry[1]),
      ),
    )
  return {
    isOpen: isOpen === true,
    look: {
      tick: Math.min(state.tick, toNumber(look.tick, state.tick, 0)),
      figures: toNumbers(look.figures),
      people: toNumbers(look.people),
    },
  }
}

/** Whoever closed the game in AFK mode is still away until they say that they are back. */
export function hydrateAfk(raw: unknown): AfkState {
  const { run, pace } = toRecord(raw)
  return {
    run: isRecord(run)
      ? {
          ticks: Math.floor(toNumber(run.ticks, 0, 0)),
          seconds: toNumber(run.seconds, 0, 0),
          earned: Object.fromEntries(
            Object.entries(toRecord(run.earned)).map(([id, amount]) => [id, toNumber(amount, 0, 0)]),
          ),
        }
      : null,
    pace: Object.fromEntries(
      Object.entries(toRecord(pace)).flatMap(([id, entry]) => {
        const { accountId, total, perDay } = toRecord(entry)
        return typeof accountId === 'string'
          ? [[id, { accountId, total: toNumber(total, 0), perDay: toNumber(perDay, 0) }]]
          : []
      }),
    ),
  }
}
