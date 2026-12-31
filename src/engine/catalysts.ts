import type { AssetId, CatalystKind, GameState } from '../types/game'
import { getEventDefinition } from './events'
import { getDealState } from './mergers'

/**
 * What gives a stock a reason to move right now, the strongest first: a deal, talk about one, shares
 * that the company buys back, or its last report. A new kind is one more word in `CatalystKind` with
 * its line here. It only reads what is public, and changes nothing.
 */
export function getCatalyst(state: GameState, id: AssetId): CatalystKind | null {
  const deal = getDealState(state, id)
  if (deal !== 'none') return deal === 'pending' ? 'deal' : 'rumour'
  const isBuying = state.events.active.some(
    ({ eventId, target }) => target.reach === 'company' && target.assetId === id && getEventDefinition(eventId)?.effects.some(({ buyback }) => buyback),
  )
  return isBuying ? 'buyback' : (state.reports[id]?.catalystKind ?? null)
}
