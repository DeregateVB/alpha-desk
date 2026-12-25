import { JOURNAL_LENGTH } from '../data/config'
import type { GameState, JournalEntry, JournalKind } from '../types/game'

/**
 * News about anybody in the world. There are dozens a minute, so they have a limit of their
 * own, or they would push out what happened to the player within minutes.
 */
const WORLD_KINDS: ReadonlySet<JournalKind> = new Set([
  'report',
  'eventStarted',
  'eventEnded',
  'leaderChanged',
  'breakthrough',
  'falseRumour',
  'founded',
  'listed',
  'delisted',
  'bankrupt',
  'mergerPlanned',
  'mergerFailed',
  'merged',
  'contractLost',
  'contractWon',
])

export const isWorldNews = (kind: JournalKind): boolean => WORLD_KINDS.has(kind)

/** Newest first. The oldest of each half drop out. */
export function trimJournal(entries: readonly JournalEntry[]): JournalEntry[] {
  let world = 0
  let own = 0
  return entries.filter(({ kind }) => (isWorldNews(kind) ? ++world : ++own) <= JOURNAL_LENGTH)
}

/** Writes down a notable moment. */
export function record(
  state: GameState,
  entry: Omit<JournalEntry, 'tick' | 'targetId'> & { targetId?: string | null },
): GameState {
  const full: JournalEntry = { targetId: null, ...entry, tick: state.tick }
  return { ...state, journal: trimJournal([full, ...state.journal]) }
}
