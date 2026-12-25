/**
 * Command line of the balance tool. Bundles the TypeScript beside it, then plays
 * the games on all processor cores. Everything about the game is in the
 * TypeScript files: this one only knows Node.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

const HELP = `Usage: npm run balance -- [scenario ...] [options]

  --games <n>   Games per variant. More games give more certain results.
  --years <n>   Market years per game.
  --journey     Plays only the company or the firm, for many hours, with someone who looks in now and
                then. Name industries instead of scenarios.
  --hours <n>   Hours of a journey. 60 if it is missing.
  --fingerprint Plays a few fixed games and prints how each one ended. Two versions of the code
                that play the same way print the same.
  --together <keys>
                Tests up to 15 switches in the same games, such as clients,dealmakers,perk:old-umbrella.
                Much cheaper than testing them one after the other.
  --against <commit>
                Plays the same games on another version too, such as origin/main, and prints both.
  --off <keys>  Switches things off in all games, such as feature:clients,job:floor.
  --list        Show all scenarios.

Without a scenario, all of them run.`

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const CACHE = `${ROOT}node_modules/.cache/balance`

if (isMainThread) await main()
else await work()

/** Plays one game after the other, for as long as the main thread sends some. */
async function work() {
  const { playJourney, runJob, takeFingerprint } = await import(workerData.bundle)
  const play = (job) =>
    job.journey ? playJourney(job.journey) : job.fingerprint ? takeFingerprint(job.fingerprint) : runJob(job)
  parentPort.on('message', (job) => parentPort.postMessage(play(job)))
}

async function main() {
  const { values, positionals } = readArguments()
  if (values.help) return console.log(HELP)
  const now = await buildBundle(ROOT)
  const { bundle } = now
  const {
    CHAPTERS, FINGERPRINT_IDS, JOURNEY_IDS, MOST_TOGETHER, SCENARIOS, SCRATCH, SWITCH_KEYS,
    findScenario, formatTogether, getTogetherId, planJobs, formatReport,
  } = await import(bundle)
  if (values.list) {
    for (const { id, question } of [...SCENARIOS, ...SCRATCH]) console.log(`${id.padEnd(10)} ${question}`)
    return
  }
  const all = [...SCENARIOS, ...SCRATCH]
  const known = values.journey ? JOURNEY_IDS : all.map(({ id }) => id)
  const unknown = positionals.filter((id) => !known.includes(id))
  if (unknown.length > 0) stop(`Unknown name: ${unknown.join(', ')}. Known: ${known.join(', ')}`)
  const readKeys = (text) => {
    const keys = text?.split(',').map((key) => (key.includes(':') ? key : `feature:${key}`))
    const wrong = keys?.filter((key) => !SWITCH_KEYS.includes(key)) ?? []
    if (wrong.length > 0) stop(`Unknown switch: ${wrong.join(', ')}. The kinds and names are in src/engine/switchList.ts.`)
    return keys
  }
  const off = readKeys(values.off)
  const together = readKeys(values.together)
  if (together && together.length > MOST_TOGETHER) stop(`--together takes at most ${MOST_TOGETHER}.`)
  const chosen = together
    ? [findScenario(getTogetherId(together))]
    : positionals.length > 0
      ? all.filter(({ id }) => positionals.includes(id))
      : SCENARIOS
  if (off) console.log(`Switched off in all games: ${off.join(', ')}\n`)

  const pool = createPool(bundle)
  if (values.fingerprint) {
    const lines = await pool.run(FINGERPRINT_IDS.map((fingerprint) => ({ fingerprint })))
    console.log(lines.map(({ line }) => line).sort((a, b) => a.slice(10).localeCompare(b.slice(10))).join('\n'))
    return pool.close()
  }
  if (values.journey) {
    console.log(`Where a player should be:\n${CHAPTERS.map(({ hours, company, firm }) => `- after ${hours} hours: ${company}. In the firm: ${firm}`).join('\n')}\n`)
    const hours = readNumber('hours', values.hours) ?? 60
    const jobs = (positionals.length > 0 ? positionals : JOURNEY_IDS).map((id) => ({ journey: { id, hours, off } }))
    console.log((await pool.run(jobs)).join('\n'))
    return pool.close()
  }
  const version = values.against && (await buildOther(values.against))
  const otherPool = version && createPool(version.bundle)
  for (const scenario of chosen) {
    const games = readNumber('games', values.games) ?? scenario.games
    const years = readNumber('years', values.years) ?? scenario.years
    const format = together ? formatTogether : formatReport
    const jobs = planJobs(scenario, games, years, off)
    if (version) {
      const old = await import(version.bundle)
      // Versions before December 25 only know the list.
      const other = old.findScenario?.(scenario.id) ?? old.SCENARIOS.find(({ id }) => id === scenario.id)
      if (other) {
        const known = jobs.filter(({ variantId }) => other.variants.some(({ id }) => id === variantId))
        console.log(`# ${values.against}\n\n${format(other, await playOnce(otherPool, version, known), games, years)}\n# Now\n`)
      } else console.log(`${values.against} does not know ${scenario.id}.\n`)
    }
    const started = Date.now()
    const results = await playOnce(pool, now, jobs)
    console.error(`${scenario.id}: ${results.length} games in ${((Date.now() - started) / 1000).toFixed(0)} s`)
    console.log(format(scenario, results, games, years))
  }
  otherPool?.close()
  pool.close()
}

function readArguments() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        games: { type: 'string' },
        years: { type: 'string' },
        hours: { type: 'string' },
        journey: { type: 'boolean' },
        fingerprint: { type: 'boolean' },
        off: { type: 'string' },
        together: { type: 'string' },
        against: { type: 'string' },
        list: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    })
  } catch (error) {
    return stop(error.message)
  }
}

function readNumber(name, text) {
  if (text === undefined) return undefined
  const value = Number(text)
  const isValid = value > 0 && Number.isFinite(value) && (name !== 'games' || Number.isInteger(value))
  return isValid ? value : stop(`--${name} needs a ${name === 'games' ? 'whole ' : ''}number above 0.`)
}

function stop(message) {
  console.error(`${message}\n\n${HELP}`)
  process.exit(1)
}

/** In a folder of its own, because the next run may start before this one ends. */
async function buildBundle(repository) {
  const { build } = await import('vite')
  mkdirSync(CACHE, { recursive: true })
  const outDir = mkdtempSync(`${CACHE}/run-`)
  process.on('exit', () => rmSync(outDir, { recursive: true, force: true }))
  await build({
    configFile: false,
    root: `${repository}/balance`,
    publicDir: false,
    logLevel: 'warn',
    build: { ssr: 'index.ts', outDir, emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'balance.mjs' } } },
  })
  const file = `${outDir}/balance.mjs`
  const hash = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16)
  return { bundle: pathToFileURL(file).href, hash }
}

/** Another version of the game, from a copy of the repository that is gone afterwards. */
async function buildOther(commit) {
  const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: 'pipe' }).trim()
  const copy = `${mkdtempSync(`${tmpdir()}/balance-`)}/copy`
  try {
    git('worktree', 'add', '--detach', copy, commit)
  } catch (error) {
    return stop(`Cannot read ${commit}: ${error.stderr}`)
  }
  try {
    symlinkSync(`${ROOT}node_modules`, `${copy}/node_modules`)
    const scratch = `${ROOT}balance/scratch`
    if (existsSync(scratch)) cpSync(scratch, `${copy}/balance/scratch`, { recursive: true })
    return await buildBundle(copy)
  } finally {
    git('worktree', 'remove', '--force', copy)
  }
}

/**
 * Plays only the games that this exact version has not played before. The same job always ends the
 * same way, so more games, a second look or a run that was cut off costs only what is missing.
 */
async function playOnce(pool, { hash }, jobs) {
  const file = `${CACHE}/played/${hash}.jsonl`
  mkdirSync(`${CACHE}/played`, { recursive: true })
  const lines = existsSync(file) ? readFileSync(file, 'utf8').split('\n').slice(0, -1) : []
  const played = new Map(lines.map((line) => JSON.parse(line)).map((result) => [JSON.stringify(result.job), result]))
  const fresh = jobs.filter((job) => !played.has(JSON.stringify(job)))
  if (fresh.length < jobs.length) console.error(`${jobs.length - fresh.length} of ${jobs.length} games were played before.`)
  const results = await pool.run(fresh, (result) => appendFileSync(file, `${JSON.stringify(result)}\n`))
  return [...jobs.flatMap((job) => played.get(JSON.stringify(job)) ?? []), ...results]
}

function createPool(bundle) {
  const workers = Array.from(
    { length: availableParallelism() },
    () => new Worker(new URL(import.meta.url), { workerData: { bundle } }),
  )
  return {
    run: (jobs, onResult) =>
      new Promise((resolve, reject) => {
        if (jobs.length === 0) resolve([])
        const waiting = [...jobs]
        const results = []
        for (const worker of workers) {
          const next = () => {
            const job = waiting.shift()
            if (job) worker.postMessage(job)
          }
          worker.removeAllListeners()
          worker.on('error', reject)
          worker.on('message', (result) => {
            results.push(result)
            onResult?.(result)
            if (results.length === jobs.length) resolve(results)
            else next()
          })
          next()
        }
      }),
    close: () => Promise.all(workers.map((worker) => worker.terminate())),
  }
}
