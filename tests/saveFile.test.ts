import { afterEach, describe, expect, it, vi } from 'vitest'
import { importSave } from '../src/engine/actions'
import { SAVE_VERSION, createInitialState } from '../src/engine/state'
import { runDays } from './helpers'
import saveV4 from './save-v4.json'

describe('save files', () => {
  it('goes on with exactly the game that was exported', () => {
    const played = runDays(createInitialState(3), 5)
    const result = importSave(createInitialState(4), JSON.stringify(played))
    expect(result).toEqual({ ok: true, state: JSON.parse(JSON.stringify(played)) })
  })

  it('opens files from older versions', () => {
    const result = importSave(createInitialState(), JSON.stringify(saveV4))
    expect(result.ok && result.state.saveVersion).toBe(SAVE_VERSION)
  })

  it.each(['', 'hello', '[]', '{"a":1}', `{"saveVersion":${SAVE_VERSION + 1}}`])(
    'refuses a file that is no usable save: %s',
    (text) => expect(importSave(createInitialState(), text).ok).toBe(false),
  )
})

describe('storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('uses the files of the desktop app when it is there', async () => {
    const files = new Map<string, string>()
    const saves = {
      read: (key: string) => files.get(key) ?? null,
      write: (key: string, text: string) => void files.set(key, text),
    }
    vi.stubGlobal('window', { alphaDeskApp: { saves } })
    vi.resetModules()
    const { loadGame, saveGame, SAVE_KEY } = await import('../src/engine/save')
    expect(loadGame()).toBeNull()
    expect(saveGame(createInitialState(5))).toBe(true)
    expect([...files.keys()]).toEqual([SAVE_KEY])
    expect(loadGame()?.rngState).toBe(createInitialState(5).rngState)
  })
})
