import {
  AUTOSAVE_INTERVAL_MS,
  BRIEFING_IDLE_SECONDS,
  HIDDEN_FPS,
  MAX_CATCH_UP_SECONDS,
  TICK_DT,
  UI_FPS,
} from '../data/config'
import type { GameState } from '../types/game'
import type { ActionResult } from './actions'
import { offerBriefing } from './briefing'
import { startClock } from './clock'
import { startSwitches, withOfferedSpeed } from './devMode'
import { dropTestGame, loadGame, loadOwnGame, saveGame } from './save'
import { createInitialState } from './state'
import { runTick } from './tick'

export type SaveStatus = 'none' | 'saved' | 'failed'

/** What shows that the player is here. Moving the mouse across a second screen does not. */
const INPUT_EVENTS = ['pointerdown', 'keydown', 'wheel'] as const

/** Immutable. A new object is published for every UI update. */
export interface GameSnapshot {
  state: GameState
  /** Why the last action was refused, if it was. */
  error: string | null
  saveStatus: SaveStatus
  /** Epoch ms of the last successful save. */
  lastSavedAt: number | null
}

/**
 * Owns the live state and all timers. The simulation runs in fixed steps. The UI
 * gets snapshots at UI_FPS, and at once after an action.
 */
export class GameStore {
  private state: GameState
  private snapshot: GameSnapshot
  private listeners = new Set<() => void>()
  private accumulator = 0
  private lastFrameAt = 0
  private lastInputAt = 0
  private lastInputTick = 0
  /** When the player last looked away from a running game. */
  private leftTick: number | undefined
  private stopFn: (() => void) | null = null

  constructor() {
    this.state = withOfferedSpeed(offerBriefing(loadGame() ?? createInitialState()))
    this.snapshot = { state: this.state, error: null, saveStatus: 'none', lastSavedAt: null }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSnapshot = (): GameSnapshot => this.snapshot

  dispatch = (action: (state: GameState) => ActionResult): ActionResult => {
    const result = action(this.state)
    if (result.ok) {
      // The real game is saved one last time, before the test game takes over.
      if (result.state.testGame && !this.state.testGame) saveGame(this.state)
      this.state = result.state
    }
    this.publish({ error: result.ok ? null : result.error })
    return result
  }

  /** Throws the test game away and goes back to the real one. */
  leaveTestGame = (): void => {
    if (!this.state.testGame) return
    dropTestGame()
    this.state = withOfferedSpeed(offerBriefing(loadOwnGame() ?? createInitialState()))
    this.publish({ error: null, saveStatus: 'none', lastSavedAt: null })
  }

  save = (): void => {
    const saved = saveGame(this.state)
    this.publish(
      saved ? { saveStatus: 'saved', lastSavedAt: Date.now() } : { saveStatus: 'failed' },
    )
  }

  start(): void {
    if (this.stopFn) return
    startSwitches()
    this.lastFrameAt = performance.now()
    const onInput = () => {
      this.lastInputAt = performance.now()
      this.lastInputTick = this.state.tick
    }
    onInput()
    const stopClock = startClock(
      this.frame,
      () => 1000 / (document.visibilityState === 'hidden' ? HIDDEN_FPS : UI_FPS),
    )
    const saveTimer = setInterval(this.save, AUTOSAVE_INTERVAL_MS)
    const onVisibility = () => {
      // What a throttled timer still owes counts for both, so it runs first.
      this.frame()
      if (document.visibilityState === 'hidden') {
        this.leftTick = this.state.tick
        this.save()
      } else {
        onInput()
        this.state = offerBriefing(this.state, this.leftTick)
        this.publish({})
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', this.save)
    for (const name of INPUT_EVENTS) window.addEventListener(name, onInput, { passive: true })
    this.stopFn = () => {
      stopClock()
      clearInterval(saveTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', this.save)
      for (const name of INPUT_EVENTS) window.removeEventListener(name, onInput)
    }
  }

  stop(): void {
    this.stopFn?.()
    this.stopFn = null
  }

  /** Runs every tick that is due. A slow or throttled timer catches up here. */
  private frame = (): void => {
    const now = performance.now()
    const elapsed = Math.min((now - this.lastFrameAt) / 1000, MAX_CATCH_UP_SECONDS)
    this.lastFrameAt = now
    if (this.state.speed === 0) return

    this.accumulator += elapsed * this.state.speed
    while (this.accumulator >= TICK_DT) {
      this.state = runTick(this.state, TICK_DT)
      this.accumulator -= TICK_DT
    }
    // Ready before the player is back, because then nothing moves away from under a click.
    if (now - this.lastInputAt >= BRIEFING_IDLE_SECONDS * 1000) {
      this.state = offerBriefing(this.state, this.lastInputTick)
    }
    // Nobody sees the screen of a hidden tab, so it is not drawn. The game itself goes on at full speed.
    if (document.visibilityState !== 'hidden') this.publish({})
  }

  private publish(changes: Partial<Omit<GameSnapshot, 'state'>>): void {
    this.snapshot = { ...this.snapshot, ...changes, state: this.state }
    for (const listener of this.listeners) listener()
  }
}

export const gameStore = new GameStore()
