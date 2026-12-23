/** Only knows Node and git. What it returns is described in buildInfo.d.ts. */
import { execFileSync } from 'node:child_process'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()

/** Reads version and time from git, so nobody has to raise a number by hand. */
export function readBuildInfo() {
  try {
    const updatedAt = git('log', '-1', '--format=%cI')
    // A clone without the whole history would count too few changes.
    const isWhole = git('rev-parse', '--is-shallow-repository') === 'false'
    const version = isWhole ? `0.${git('rev-list', '--count', '--first-parent', 'HEAD')}` : null
    return { version, updatedAt }
  } catch {
    return { version: null, updatedAt: null }
  }
}
