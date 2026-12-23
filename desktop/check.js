/**
 * Plays with the packaged app for a few seconds, to see what only a real computer
 * can show: `node check.js <path of the program>`.
 */
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { _electron } from 'playwright-core'

const SECONDS = 5
/** Timers of a throttled window run once per second at most, instead of ten times. */
const MIN_RUNS = SECONDS * 8

const executablePath = path.resolve(process.argv[2])
const userData = mkdtempSync(path.join(tmpdir(), 'alpha-desk-'))
const savePath = path.join(userData, 'saves', 'alpha-desk.save.json')

/** Runs something in the app itself, with its only window. */
const control = (app, action) =>
  app.evaluate(({ BrowserWindow }, name) => {
    const [window] = BrowserWindow.getAllWindows()
    if (name === 'cover') {
      const cover = new BrowserWindow({ ...window.getBounds(), alwaysOnTop: true })
      cover.setBounds(window.getBounds())
      return cover.loadURL('data:text/html,cover')
    }
    window[name]()
  }, action)

const readTick = () => JSON.parse(readFileSync(savePath, 'utf8')).tick

function expect(isTrue, message) {
  console.log(`${isTrue ? 'ok    ' : 'FAILED'} ${message}`)
  if (!isTrue) process.exitCode = 1
}

async function launch() {
  const args = [`--user-data-dir=${userData}`]
  // Linux refuses the sandbox to the root user of a container.
  if (process.platform === 'linux') args.push('--no-sandbox')
  const app = await _electron.launch({ executablePath, args })
  const page = await app.firstWindow()
  await page.getByRole('button', { name: 'Save', exact: true }).waitFor()
  return { app, page }
}

async function countTimerRuns(page) {
  await page.evaluate(() => {
    window.runs = 0
    clearInterval(window.counter)
    window.counter = setInterval(() => (window.runs += 1), 100)
  })
  await wait(SECONDS * 1000)
  return page.evaluate(() => window.runs)
}

let { app, page } = await launch()
for (const action of ['focus', 'minimize', 'restore', 'cover']) {
  await control(app, action)
  const runs = await countTimerRuns(page)
  expect(runs >= MIN_RUNS, `full speed after "${action}": ${runs} of ${SECONDS * 10} runs`)
}
await app.close()
expect(existsSync(savePath), 'saves the game when it closes')
const saved = readTick()
expect(saved >= SECONDS * 4 * 15, `the game went on all the time: ${saved} ticks`)

;({ app, page } = await launch())
await page.getByRole('button', { name: 'Save', exact: true }).click()
expect(readTick() >= saved, 'goes on with the saved game')
await app.close()
