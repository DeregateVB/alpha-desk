/**
 * Command line of the balance tool. Bundles the TypeScript beside it, then plays
 * the games on all processor cores. Everything about the game is in the
 * TypeScript files: this one only knows Node.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { gzipSync } from 'node:zlib'
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'

const HELP = `Usage: npm run balance -- [scenario ...] [options]

  --games <n>   Exactly so many games per variant. Without it, a variant stops once its answers are certain.
  --years <n>   Market years per game.
  --journey     Plays only the company or the firm, for many hours, with someone who looks in now and
                then. Name industries instead of scenarios.
  --hours <n>   Hours of a journey. 60 if it is missing.
  --fingerprint Plays a few fixed games and prints how each one ended. Two versions of the code
                that play the same way print the same.
  --together <keys>
                Tests up to 15 switches in the same games, such as clients,dealmakers,perk:old-umbrella.
                Much cheaper than testing them one after the other.
  --at <hours>  With --together: starts from the trading firm after 5, 15, 50, 100 or 200 hours.
  --health      Plays those firms with three kinds of players and prints only what is strange.
  --robot       Presses every button at random while firms of all ages play, and prints which rules of
                balance/rules.ts broke, where money came from and how often things happened.
  --pace <n>    With --robot: buttons per market day. 0.5 if it is missing, 0 only plays normally.
  --minutes <n> Minutes of play per game of --health, --robot or --audit. 5 if it is missing.
  --audit       Says why money rests: skip and hold reasons, order sizes, the inverse fund, people who
                look for a job and the pace. Name stations or files with a save. All stations without one.
  --stations    Makes those firms again, after a change of how fast a firm grows. Takes a quarter of an
                hour, so run it in the background. Name some, such as firm-050h-1, to make only those.
  --against <commit>
                Plays the same games on another version too, such as origin/main, and prints both.
  --off <keys>  Switches things off in all games, such as feature:clients,job:floor.
  --checkpoint <folder>
                For long runs in pieces: writes <scenario>.json and <scenario>.md there after every
                chunk of games, and the same command goes on where it stopped.
  --chunk <n>   With --checkpoint: games per variant in one chunk. 4 if it is missing.
  --chunks <n>  With --checkpoint: stop after so many chunks. All that are open without it.
  --list        Show all scenarios.

Without a scenario, all of them run.`

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const STATIONS = `${ROOT}balance/stations`
/** After so many games per variant it looks whether the answers are certain. */
const GAMES_AT_ONCE = 4
const CACHE = `${ROOT}node_modules/.cache/balance`

if (isMainThread) await main()
else await work()

/** Plays one game after the other, for as long as the main thread sends some. */
async function work() {
  const { checkHealth, makeStation, playJourney, runAudit, runJob, runRobot, takeFingerprint } = await import(workerData.bundle)
  const play = (job) => {
    if (job.journey) return playJourney(job.journey)
    if (job.fingerprint) return takeFingerprint(job.fingerprint)
    if (job.audit) return runAudit(job.audit)
    if (job.robot) return runRobot(job.robot)
    if (job.station) return makeStation(job.station)
    return job.health ? checkHealth(job.health) : runJob(job)
  }
  parentPort.on('message', (job) => parentPort.postMessage(play(job)))
}

async function main() {
  const { values, positionals } = readArguments()
  if (values.help) return console.log(HELP)
  const now = await buildBundle(ROOT)
  const { bundle } = now
  const {
    CHAPTERS, FINGERPRINT_IDS, JOURNEY_IDS, MOST_TOGETHER, OPT_IN, SCENARIOS, SCRATCH, STATION_HOURS, STATION_IDS,
    SWITCH_KEYS, findScenario, formatHealth, formatRobots, formatTogether, getOpenVariants, getTogetherId, planHealth, planJobs, planRobots, formatReport, unpackSave,
  } = await import(bundle)
  if (values.list) {
    for (const { id, question } of [...SCENARIOS, ...OPT_IN, ...SCRATCH]) console.log(`${id.padEnd(10)} ${question}`)
    return
  }
  const all = [...SCENARIOS, ...OPT_IN, ...SCRATCH]
  const known = values.audit ? [...STATION_IDS, ...positionals.filter((path) => existsSync(path))] : values.stations ? STATION_IDS : values.journey ? JOURNEY_IDS : all.map(({ id }) => id)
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
  const at = readNumber('at', values.at)
  if (at && (!together || !STATION_HOURS.includes(at))) stop(`--at needs --together, and one of ${STATION_HOURS.join(', ')}.`)
  const chosen = together
    ? [findScenario(getTogetherId(together, at))]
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
  if (values.stations) {
    mkdirSync(STATIONS, { recursive: true })
    const save = ({ id, text }) => writeFileSync(`${STATIONS}/${id}.gz`, gzipSync(text, { level: 9 }))
    const wanted = positionals.length > 0 ? positionals : STATION_IDS
    const made = await pool.run(wanted.map((station) => ({ station })), save)
    console.log(`Made ${made.length} firms in balance/stations/.`)
    return pool.close()
  }
  if (values.health) {
    const jobs = planHealth(readNumber('minutes', values.minutes) ?? 5, off).map((health) => ({ health }))
    console.log(formatHealth(await pool.run(jobs)))
    return pool.close()
  }
  if (values.audit) {
    const minutes = readNumber('minutes', values.minutes) ?? 5
    const wanted = positionals.length > 0 ? positionals : STATION_IDS
    const jobs = await Promise.all(
      wanted.map(async (id) => {
        if (STATION_IDS.includes(id)) return { audit: { id, minutes } }
        const text = await unpackSave(readFileSync(id, 'utf8'))
        return text ? { audit: { id: basename(id), text, minutes } } : stop(`${id} is not a whole save.`)
      }),
    )
    const texts = new Map((await pool.run(jobs)).map(({ id, text }) => [id, text]))
    console.log(jobs.map(({ audit }) => texts.get(audit.id)).join('\n\n'))
    return pool.close()
  }
  if (values.robot) {
    const jobs = planRobots(readNumber('minutes', values.minutes) ?? 5, readNumber('games', values.games) ?? 2, Number(values.pace ?? 0.5))
    const source = readFileSync(`${ROOT}src/engine/tick.ts`, 'utf8').split('const STAGES')[1].split('\n]')[0]
    const stages = [...source.matchAll(/^  (?:partOf\('\w+', )?(\w+)\)?,/gm)].map(([, name]) => name)
    console.log(formatRobots(await pool.run(jobs.map((robot) => ({ robot }))), stages))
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
    const most = readNumber('games', values.games) ?? scenario.games
    const years = readNumber('years', values.years) ?? scenario.years
    const format = together ? formatTogether : formatReport
    if (values.checkpoint) {
      await playInChunks(pool, now, { scenario, most, years, off, format })
      continue
    }
    const started = Date.now()
    let games = values.games || together ? most : Math.min(GAMES_AT_ONCE, most)
    let jobs = planJobs(scenario, games, years, off)
    let results = await playOnce(pool, now, jobs)
    // Only where the answer is still open, more games are played.
    for (let open; games < most && (open = getOpenVariants(scenario, results)).length > 0; ) {
      const before = games
      games = Math.min(games + GAMES_AT_ONCE, most)
      const seeds = new Set(planJobs(scenario, before, years, off).map(({ seed }) => seed))
      const more = planJobs(scenario, games, years, off).filter(({ variantId, seed }) => open.includes(variantId) && !seeds.has(seed))
      jobs = [...jobs, ...more]
      results = [...results, ...(await playOnce(pool, now, more))]
    }
    const all = most * scenario.variants.length
    const seconds = ((Date.now() - started) / 1000).toFixed(0)
    const saved = !together && jobs.length < all ? ` The other ${all - jobs.length} could not have changed an answer.` : ''
    console.error(`${scenario.id}: ${jobs.length} games in ${seconds} s.${saved}`)
    if (version) {
      const old = await import(version.bundle)
      // Versions before December 25 only know the list.
      const other = old.findScenario?.(scenario.id) ?? old.SCENARIOS.find(({ id }) => id === scenario.id)
      if (other) {
        const known = jobs.filter(({ variantId }) => other.variants.some(({ id }) => id === variantId))
        console.log(`# ${values.against}\n\n${format(other, await playOnce(otherPool, version, known), games, years)}\n# Now\n`)
      } else console.log(`${values.against} does not know ${scenario.id}.\n`)
    }
    console.log(format(scenario, results, games, years))
  }
  otherPool?.close()
  pool.close()

  async function playInChunks(pool, { bundle, hash }, { scenario, most, years, off, format }) {
    const { getFinished, planChunks, readCheckpoint } = await import(bundle)
    mkdirSync(values.checkpoint, { recursive: true })
    const file = `${values.checkpoint}/${scenario.id.replaceAll(/[^\w-]+/g, '_')}`
    const jobs = planJobs(scenario, most, years, off)
    const done = readCheckpoint(existsSync(`${file}.json`) ? readFileSync(`${file}.json`, 'utf8') : null, hash)
    const chunks = planChunks(jobs, done, readNumber('chunk', values.chunk) ?? GAMES_AT_ONCE)
    const write = (path, text) => {
      // Written beside and then renamed, so that a run that is cut off leaves a whole file.
      writeFileSync(`${path}.part`, text)
      renameSync(`${path}.part`, path)
    }
    for (const chunk of chunks.slice(0, readNumber('chunks', values.chunks) ?? chunks.length)) {
      done.push(...(await pool.run(chunk)))
      write(`${file}.json`, JSON.stringify({ version: hash, results: done }))
      const { results, seeds } = getFinished(jobs, done)
      write(`${file}.md`, `${format(scenario, results, seeds, years)}\n`)
      console.error(`${scenario.id}: ${seeds} of ${most} games per variant.`)
    }
    const { results, seeds } = getFinished(jobs, done)
    if (seeds > 0) console.log(format(scenario, results, seeds, years))
    if (seeds < most) console.log(`Not finished. The same command goes on from ${file}.json.`)
  }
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
        at: { type: 'string' },
        audit: { type: 'boolean' },
        health: { type: 'boolean' },
        robot: { type: 'boolean' },
        pace: { type: 'string' },
        minutes: { type: 'string' },
        stations: { type: 'boolean' },
        list: { type: 'boolean' },
        checkpoint: { type: 'string' },
        chunk: { type: 'string' },
        chunks: { type: 'string' },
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
    // The firms in `stations/`.
    assetsInclude: ['**/*.gz'],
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
