/**
 * Command line of the balance tool. Bundles the TypeScript beside it, then plays
 * the games on all processor cores. Everything about the game is in the
 * TypeScript files: this one only knows Node.
 */
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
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
  --off <keys>  Switches things off in all games, such as feature:clients,job:floor.
  --list        Show all scenarios.

Without a scenario, all of them run.`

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
  const bundle = await buildBundle()
  const { CHAPTERS, FINGERPRINT_IDS, JOURNEY_IDS, SCENARIOS, SWITCH_KEYS, planJobs, formatReport } = await import(bundle)
  if (values.list) {
    for (const { id, question } of SCENARIOS) console.log(`${id.padEnd(10)} ${question}`)
    return
  }
  const known = values.journey ? JOURNEY_IDS : SCENARIOS.map(({ id }) => id)
  const unknown = positionals.filter((id) => !known.includes(id))
  if (unknown.length > 0) stop(`Unknown name: ${unknown.join(', ')}. Known: ${known.join(', ')}`)
  const chosen = SCENARIOS.filter(({ id }) => positionals.length === 0 || positionals.includes(id))

  const off = values.off?.split(',')
  const wrong = off?.filter((key) => !SWITCH_KEYS.includes(key)) ?? []
  if (wrong.length > 0) stop(`Unknown switch: ${wrong.join(', ')}. Known: ${SWITCH_KEYS.join(', ')}`)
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
  for (const scenario of chosen) {
    const games = readNumber('games', values.games) ?? scenario.games
    const years = readNumber('years', values.years) ?? scenario.years
    const started = Date.now()
    const results = await pool.run(planJobs(scenario, games, years, off))
    console.error(`${scenario.id}: ${results.length} games in ${((Date.now() - started) / 1000).toFixed(0)} s`)
    console.log(formatReport(scenario, results, games, years))
  }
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

async function buildBundle() {
  const { build } = await import('vite')
  const root = fileURLToPath(new URL('.', import.meta.url))
  const outDir = fileURLToPath(new URL('../node_modules/.cache/balance', import.meta.url))
  await build({
    configFile: false,
    root,
    publicDir: false,
    logLevel: 'warn',
    build: { ssr: 'index.ts', outDir, emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'balance.mjs' } } },
  })
  return new URL('../node_modules/.cache/balance/balance.mjs', import.meta.url).href
}

function createPool(bundle) {
  const workers = Array.from(
    { length: availableParallelism() },
    () => new Worker(new URL(import.meta.url), { workerData: { bundle } }),
  )
  return {
    run: (jobs) =>
      new Promise((resolve, reject) => {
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
            if (results.length === jobs.length) resolve(results)
            else next()
          })
          next()
        }
      }),
    close: () => Promise.all(workers.map((worker) => worker.terminate())),
  }
}
