/**
 * What changed for the player, by version. Every change brings a file of its own in
 * `changes/`, so two changes never touch the same line. Its version and date come from
 * git: the version in which the file came to `main`. So nobody writes a number.
 */
import { HISTORY } from './history'

/** What git knows, from `buildInfo.js`. Empty when the clone does not have the whole history. */
export interface VersionFacts {
  /** When each version was finished, starting with version 1. */
  dates: readonly string[]
  /** The version that brought each file of `changes/`, by file name. */
  changes: Readonly<Record<string, number>>
}

export interface Change {
  title: string
  points: readonly string[]
}

export interface Release {
  /** Null for changes that are not in a finished version yet. */
  version: number | null
  /** ISO date, null when it is not known. */
  date: string | null
  changes: Change[]
}

const FILES = import.meta.glob<string>('./changes/*.md', { query: '?raw', import: 'default', eager: true })

/** The first line is `# ` and what is new. Lines that start with `- ` say more. */
export function parseChange(text: string): Change {
  const lines = text.split('\n').map((line) => line.trim())
  const take = (start: string) => lines.filter((line) => line.startsWith(start)).map((line) => line.slice(start.length))
  return { title: take('# ')[0] ?? '', points: take('- ') }
}

/** File name and content of every change that has a file. */
export const CHANGE_FILES: readonly { name: string; change: Change }[] = Object.entries(FILES).map(
  ([path, text]) => ({ name: path.slice(path.lastIndexOf('/') + 1), change: parseChange(text) }),
)

/** The newest first. Versions that changed nothing for the player are left out. */
export function getReleases(facts: VersionFacts, files = CHANGE_FILES): Release[] {
  const all = [
    ...files.map(({ name, change }) => ({ version: facts.changes[name] ?? null, change })),
    ...HISTORY.map(({ version, title, points = [] }) => ({ version, change: { title, points } })),
  ]
  const releases = new Map<number | null, Release>()
  for (const { version, change } of all) {
    const known = releases.get(version)
    if (known) known.changes.push(change)
    else releases.set(version, { version, date: (version !== null && facts.dates[version - 1]) || null, changes: [change] })
  }
  return [...releases.values()].sort((a, b) => (b.version ?? Infinity) - (a.version ?? Infinity))
}
