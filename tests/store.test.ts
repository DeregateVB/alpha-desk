import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BRIEFING_IDLE_SECONDS, MAX_CATCH_UP_SECONDS, TICKS_PER_SECOND } from '../src/data/config'
import { GameStore } from '../src/engine/store'

/** The game in a browser window that nobody touches. */

const MINUTE = 60_000
let now = 0
let isHidden = false
let page: EventTarget & { visibilityState?: string }
let game: GameStore

/** The next step of the game loop, this much later. */
function wait(milliseconds: number) {
  now += milliseconds
  vi.advanceTimersByTime(100)
}

beforeEach(() => {
  vi.useFakeTimers()
  now = 0
  isHidden = false
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  page = new EventTarget()
  Object.defineProperty(page, 'visibilityState', { get: () => (isHidden ? 'hidden' : 'visible') })
  vi.stubGlobal('document', page)
  vi.stubGlobal('window', new EventTarget())
  game = new GameStore()
  game.start()
})

afterEach(() => {
  game.stop()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const read = () => game.getSnapshot().state

describe('without a click', () => {
  it('goes on as usual, and never goes into AFK mode by itself', { tags: 'slow' }, () => {
    for (let i = 0; i < 3; i++) {
      const before = read().tick
      wait(30 * MINUTE)
      expect(read().afk.run).toBeNull()
      expect(read().tick - before).toBeCloseTo(MAX_CATCH_UP_SECONDS * TICKS_PER_SECOND, -1)
    }
  })

  it('has the briefing ready once the player was gone for a while', () => {
    wait(MINUTE)
    wait(MINUTE)
    expect(read().briefing.isOpen).toBe(false)
    wait(BRIEFING_IDLE_SECONDS * 1000)
    expect(read().briefing.isOpen).toBe(true)
  })

  it('leaves a player alone who is there', { tags: 'slow' }, () => {
    for (let i = 0; i < 4; i++) {
      wait((BRIEFING_IDLE_SECONDS * 1000) / 3)
      window.dispatchEvent(new Event('pointerdown'))
    }
    expect(read().briefing.isOpen).toBe(false)
  })
})
