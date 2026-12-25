/**
 * `npm run ready`: everything that has to be true before a merge, in one command. Merges the
 * newest main, builds, runs the tests and prints a few lines.
 *
 * The work goes on by itself in the background, because it can take longer than one command may.
 * If this stops with "still running", the same command waits for the same run.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { CACHE, getTree, git, hasPassed, requireClean, ROOT, setPassed, stop, tryGit, wait } from './shared.js'

const LOG = `${CACHE}/log.txt`
const RUN = `${CACHE}/run.json`
const REPORT = `${CACHE}/report.json`
/** One command may take 10 minutes. */
const WAIT_SECONDS = 540
const MOST_OUTPUT = 5000

/**
 * All that the slow tests can see, which `tests/slowTests.test.ts` checks. If none of it differs
 * from main, they would only repeat what passed there.
 */
const PLAYED = ['src/engine', 'src/data', 'src/types', 'balance', 'tests', 'package-lock.json', 'vite.config.ts']

if (process.argv.includes('--work')) work()
else await main()

async function main() {
  let run = readRun()
  if (!run) {
    requireClean()
    git('fetch', '-q', 'origin', 'main')
    const merge = tryGit('merge', '--no-edit', 'origin/main')
    if (!merge.ok) {
      const files = git('diff', '--name-only', '--diff-filter=U')
      stop(files ? `main does not fit. Solve these, commit, and run it again:\n${files}` : merge.text)
    }
    if (hasPassed(getTree())) return console.log('READY: exactly this version has passed already.')
    rmSync(REPORT, { force: true })
    const log = openSync(LOG, 'w')
    const child = spawn(process.execPath, [import.meta.filename, '--work'], { cwd: ROOT, detached: true, stdio: ['ignore', log, log] })
    child.unref()
    run = { pid: child.pid }
    writeFileSync(RUN, JSON.stringify(run))
  }
  for (let i = 0; i < WAIT_SECONDS && isAlive(run.pid); i++) await wait(1)
  if (isAlive(run.pid)) return console.log('Still running. Do not change any file, and run the same command again to wait for it.')
  rmSync(RUN, { force: true })
  const text = readFileSync(LOG, 'utf8').trim()
  console.log(text.length > MOST_OUTPUT ? `${text.slice(0, MOST_OUTPUT)}\n(more in ${LOG})` : text)
  if (!text.includes('READY:')) process.exit(1)
}

function readRun() {
  if (!existsSync(RUN)) return null
  const run = JSON.parse(readFileSync(RUN, 'utf8'))
  return isAlive(run.pid) ? run : null
}

function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

function work() {
  const started = Date.now()
  const tree = getTree()
  const build = run('npm', 'run', '-s', 'build')
  if (!build.ok) return console.log(`FAILED: the build.\n${build.text}`)

  const isSamePlay = tryGit('diff', '--quiet', 'origin/main', 'HEAD', '--', ...PLAYED).ok
  const tests = runTests(...(isSamePlay ? ['--tagsFilter=!slow'] : []))
  let note = isSamePlay ? 'Slow tests left out, because nothing that they play differs from main.' : ''
  if (!tests.ok) {
    const late = findLate()
    if (late.length === 0) return console.log(`FAILED: tests.\n${tests.text}`)
    // A busy computer is no mistake in the game. Alone they have all the time they need.
    const again = runTests(...late)
    if (!again.ok) return console.log(`FAILED: tests, also on their own.\n${again.text}`)
    note += ` Ran out of time at first, and passed on their own: ${late.map((file) => file.split('/').at(-1)).join(', ')}.`
  }
  if (git('status', '--porcelain') || getTree() !== tree) return console.log('FAILED: files changed during the run. Run it again.')
  setPassed(tree)
  const count = tests.text.match(/Tests\s+(.*)/)?.[1] ?? ''
  console.log(`READY: build and tests passed in ${Math.round((Date.now() - started) / 60_000)} minutes (${count}). ${note}`.trim())
}

function run(command, ...args) {
  const { status, stdout, stderr } = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 ** 28, env: { ...process.env, NO_COLOR: '1' } })
  return { ok: status === 0, text: `${stdout}${stderr}`.trim() }
}

function runTests(...args) {
  return run('npx', 'vitest', 'run', '--reporter=agent', '--reporter=json', `--outputFile.json=${REPORT}`, ...args)
}

/** The files of the tests that failed, if all of them only ran out of time. Otherwise none. */
function findLate() {
  if (!existsSync(REPORT)) return []
  const files = JSON.parse(readFileSync(REPORT, 'utf8')).testResults.filter(({ status }) => status === 'failed')
  const isLate = ({ assertionResults }) => {
    const failed = assertionResults.filter(({ status }) => status === 'failed')
    return failed.length > 0 && failed.every(({ failureMessages }) => failureMessages.every((text) => /timed out in/.test(text)))
  }
  return files.every(isLate) ? files.map(({ name }) => name) : []
}
