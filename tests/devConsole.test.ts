import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAt } from '../balance/stations'
import { giveLevels, giveMoney, giveSkillPoints, startTestGame } from '../src/engine/actions/dev'
import { importSave, resetGame } from '../src/engine/actions'
import { FIRM_ID, getAccount } from '../src/engine/accounts'
import { getSkillPoints } from '../src/engine/skillTree'
import { loadGame, SAVE_KEY, saveGame, TEST_SAVE_KEY } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { ActionResult } from '../src/engine/actions'

const unwrap = (result: ActionResult) => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

describe('dev console', () => {
  const saved = new Map<string, string>()
  const setDev = (isDev: boolean) => vi.stubGlobal('location', { search: isDev ? '?dev' : '' })

  beforeEach(() => {
    saved.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    })
    setDev(true)
  })
  afterEach(() => vi.unstubAllGlobals())

  it('gives nothing outside dev mode', () => {
    setDev(false)
    expect(giveMoney(createInitialState(), 100).ok).toBe(false)
  })

  it('keeps the real save apart from the test game', () => {
    const real = createInitialState()
    saveGame(real)
    const before = saved.get(SAVE_KEY)
    const test = unwrap(giveMoney(real, 100))
    saveGame(test)
    saveGame(unwrap(resetGame(test)))
    saveGame(unwrap(importSave(test, before ?? '')))
    expect(saved.get(SAVE_KEY)).toBe(before)
    expect(loadGame()?.testGame).toBe(true)
    setDev(false)
    expect(loadGame()?.testGame).toBeUndefined()
    expect(importSave(real, saved.get(TEST_SAVE_KEY) ?? '').ok).toBe(false)
  })

  it('gives money, levels and skill points, which survive a save', () => {
    const start = unwrap(startTestGame(createInitialState(), createAt(15)(1)))
    const [first] = start.staff
    expect(first).toBeDefined()
    let state = unwrap(giveMoney(start, 1000))
    expect(getAccount(state, FIRM_ID)!.cash).toBe(getAccount(start, FIRM_ID)!.cash + 1000)
    state = unwrap(giveLevels(state, 3))
    expect(state.staff[0]!.level).toBe(first!.level + 3)
    const { total } = getSkillPoints(state.staff[0]!)
    state = unwrap(giveSkillPoints(state, 5))
    expect(getSkillPoints(state.staff[0]!).total).toBe(total + 5)
    saveGame(state)
    expect(getSkillPoints(loadGame()!.staff[0]!).total).toBe(total + 5)
  })

  it('is never used by the balance tool', () => {
    const files = import.meta.glob<string>('../balance/**/*.ts', { query: '?raw', import: 'default', eager: true })
    expect(Object.values(files).filter((text) => text.includes('actions/dev'))).toEqual([])
  })
})
