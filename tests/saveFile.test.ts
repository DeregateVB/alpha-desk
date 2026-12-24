import { afterEach, describe, expect, it, vi } from 'vitest'
import { importSave } from '../src/engine/actions'
import { packSave, unpackSave } from '../src/engine/saveText'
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

describe('save as text', () => {
  const json = JSON.stringify(runDays(createInitialState(3), 2))

  it('comes back unchanged and is much shorter', async () => {
    const text = await packSave(json)
    expect(text.length).toBeLessThan(json.length / 2)
    expect(await unpackSave(text)).toBe(json)
  })

  it('survives line breaks and spaces', async () => {
    const text = (await packSave(json)).replace(/.{70}/g, '$&\r\n')
    expect(await unpackSave(`  ${text}\n`)).toBe(json)
  })

  it('keeps names with any letters', async () => {
    expect(await unpackSave(await packSave('{"name":"Käthe 株"}'))).toBe('{"name":"Käthe 株"}')
  })

  it('notices when a part is missing', async () => {
    const text = await packSave(json)
    expect(await unpackSave(text.slice(0, -40))).toBeNull()
    expect(await unpackSave('ALPHADESK1:hello!')).toBeNull()
  })

  it('leaves files from before alone', async () => {
    expect(await unpackSave(json)).toBe(json)
  })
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
