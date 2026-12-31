import { CHRONICLE_LENGTH, JOURNAL_LENGTH } from '../data/config'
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
  'mergerRumour',
  'mergerPlanned',
  'mergerFailed',
  'merged',
  'spunOff',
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

/** Turning points of the company that the news is about. */
const CHRONICLE_KINDS: ReadonlySet<JournalKind> = new Set(['listed', 'leaderChanged', 'breakthrough', 'mergerFailed', 'merged', 'spunOff'])

function remember(companies: GameState['companies'], { kind, label, tick, targetId }: JournalEntry): GameState['companies'] {
  const company = targetId !== null && Object.hasOwn(companies, targetId) ? companies[targetId] : undefined
  if (!company || targetId === null || !CHRONICLE_KINDS.has(kind)) return companies
  const chronicle = [{ kind, label, tick }, ...(company.chronicle ?? [])].slice(0, CHRONICLE_LENGTH)
  return { ...companies, [targetId]: { ...company, chronicle } }
}

/** Writes down a notable moment, also in the short history of the company that it is about. */
export function record(
  state: GameState,
  entry: Omit<JournalEntry, 'tick' | 'targetId'> & { targetId?: string | null },
): GameState {
  const full: JournalEntry = { targetId: null, ...entry, tick: state.tick }
  return { ...state, companies: remember(state.companies, full), journal: trimJournal([full, ...state.journal]) }
}
