/**
 * The desktop app: a window around the same build that runs in the browser. It
 * knows nothing about the game. Everything it offers the game is in preload.cjs.
 */
import {
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, ipcMain, net, protocol } from 'electron'

const ORIGIN = 'app://game'
const GAME_DIR = path.join(import.meta.dirname, app.isPackaged ? 'game' : '../dist')
const SAVE_DIR = path.join(app.getPath('userData'), 'saves')

/** The game loads nothing from the internet, and may not start to. */
const CONTENT_POLICY =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:"

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

// Two running games would overwrite each other's save.
if (app.requestSingleInstanceLock()) start()
else app.quit()

async function start() {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (window?.isMinimized()) window.restore()
    window?.focus()
  })
  app.on('window-all-closed', () => app.quit())
  answer('save:read', readSave)
  answer('save:write', writeSave)

  await app.whenReady()
  protocol.handle('app', serveGame)
  openWindow()
}

function openWindow() {
  const window = new BrowserWindow({
    name: 'main',
    windowStatePersistence: true,
    width: 1440,
    height: 900,
    minWidth: 480,
    minHeight: 400,
    backgroundColor: '#0c1210',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      // The game goes on at full speed while it is minimized or covered. The page
      // then never counts as hidden either.
      backgroundThrottling: false,
    },
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => {
    if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault()
  })
  window.loadURL(`${ORIGIN}/index.html`)
}

/** Answers with a file of the game, and with nothing outside its folder. */
async function serveGame(request) {
  const file = path.join(GAME_DIR, decodeURIComponent(new URL(request.url).pathname))
  if (!file.startsWith(GAME_DIR + path.sep)) return new Response(null, { status: 404 })
  try {
    const response = await net.fetch(pathToFileURL(file).href)
    const headers = new Headers(response.headers)
    headers.set('Content-Security-Policy', CONTENT_POLICY)
    return new Response(response.body, { status: response.status, headers })
  } catch {
    return new Response(null, { status: 404 })
  }
}

// Saves -----------------------------------------------------------------------

/** The game waits for these, so that it can load at once and save while it closes. */
function answer(channel, handler) {
  ipcMain.on(channel, (event, ...args) => {
    try {
      event.returnValue = { value: handler(...args) }
    } catch (error) {
      event.returnValue = { error: String(error) }
    }
  })
}

function getSavePath(key) {
  if (!/^[a-z-]+(:[a-z-]+)*$/.test(key)) throw new Error(`Bad save key: ${key}`)
  return path.join(SAVE_DIR, `${key.replaceAll(':', '.')}.json`)
}

function readSave(key) {
  try {
    return readFileSync(getSavePath(key), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const written = new Set()

/** Replaces the old save only once the new one is complete, in case the power fails. */
function writeSave(key, text) {
  const target = getSavePath(key)
  const draft = `${target}.new`
  mkdirSync(SAVE_DIR, { recursive: true })
  const file = openSync(draft, 'w')
  try {
    writeFileSync(file, text)
    fsyncSync(file)
  } finally {
    closeSync(file)
  }
  // Keeps the save from before this start, in case something went wrong with it.
  if (!written.has(key) && existsSync(target)) copyFileSync(target, `${target}.previous`)
  written.add(key)
  renameSync(draft, target)
}
