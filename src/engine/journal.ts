import { JOURNAL_LENGTH } from '../data/config'
import type { GameState, JournalEntry } from '../types/game'

/** Writes down a notable moment. Newest first, and the oldest drop out. */
export function record(
  state: GameState,
  entry: Omit<JournalEntry, 'tick' | 'targetId'> & { targetId?: string | null },
): GameState {
  const full: JournalEntry = { targetId: null, ...entry, tick: state.tick }
  return { ...state, journal: [full, ...state.journal].slice(0, JOURNAL_LENGTH) }
}
