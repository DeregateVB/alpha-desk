import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** What `ready.js` and `land.js` share. Both print a few lines and never a whole log. */

export const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const CACHE = `${ROOT}node_modules/.cache/ready`
const PASSED = `${CACHE}/passed.json`

mkdirSync(CACHE, { recursive: true })

export const git = (...args) =>
  execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** Like `git`, for a command whose failure is an answer. */
export const tryGit = (...args) => {
  const { status, stdout, stderr } = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  return { ok: status === 0, text: `${stdout}${stderr}`.trim() }
}

export const isAncestor = (older, newer) => tryGit('merge-base', '--is-ancestor', older, newer).ok

export function stop(message) {
  console.log(`STOPPED: ${message}`)
  process.exit(1)
}

export const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

/** Everything that was committed, as one word. Two commits with the same files have the same one. */
export const getTree = () => git('rev-parse', 'HEAD^{tree}')

export const hasPassed = (tree) => existsSync(PASSED) && JSON.parse(readFileSync(PASSED, 'utf8')).tree === tree
export const setPassed = (tree) => writeFileSync(PASSED, JSON.stringify({ tree }))

export const requireClean = () => {
  if (git('status', '--porcelain')) stop('there are changes without a commit.')
}
