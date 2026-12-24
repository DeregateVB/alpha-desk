/** Only knows Node and git. What it returns is described in buildInfo.d.ts. */
import { execFileSync } from 'node:child_process'
import path from 'node:path'

const CHANGES = 'src/changelog/changes'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

/** Reads version, time and what came when from git, so nobody has to raise a number by hand. */
export function readBuildInfo() {
  const info = { version: null, updatedAt: null, dates: [], changes: {} }
  try {
    info.updatedAt = git('log', '-1', '--format=%cI')
    // A clone without the whole history would count too few changes.
    if (git('rev-parse', '--is-shallow-repository') !== 'false') return info
    const commits = git('log', '--first-parent', '--reverse', '--format=%H %cI').split('\n')
    const versions = new Map(commits.map((line, index) => [line.split(' ')[0], index + 1]))
    info.version = `0.${commits.length}`
    info.dates = commits.map((line) => line.split(' ')[1])
    info.changes = readChanges(versions)
  } catch {
    // Without git the game only says less about itself.
  }
  return info
}

/** The version in which each file of the changelog came to this branch, by file name. */
function readChanges(versions) {
  // -m shows what a merge brought. The newest comes last, so a file that was brought back counts from then.
  const log = git('log', '--first-parent', '-m', '--reverse', '--no-renames', '--diff-filter=A', '--name-only', '--format=commit %H', '--', CHANGES)
  const changes = {}
  let version
  for (const line of log.split('\n').filter(Boolean)) {
    if (line.startsWith('commit ')) version = versions.get(line.slice(7))
    else changes[path.basename(line)] = version
  }
  return changes
}
