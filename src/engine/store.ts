import {
  AFK_IDLE_MINUTES,
  AUTOSAVE_INTERVAL_MS,
  MAX_CATCH_UP_SECONDS,
  TICK_DT,
  UI_FPS,
} from '../data/config'
import type { GameState } from '../types/game'
import { startAfk, type ActionResult } from './actions'
import { offerBriefing } from './briefing'
import { getOfferedSpeeds } from './devMode'
import { loadGame, saveGame } from './save'
import { createInitialState } from './state'
import { runTick } from './tick'

export type SaveStatus = 'none' | 'saved' | 'failed'

/** What shows that the player is here. Moving the mouse across a second screen does not. */
const INPUT_EVENTS = ['pointerdown', 'keydown', 'wheel'] as const

/** A save from dev mode may run too fast for a normal game. */
const withOfferedSpeed = (state: GameState): GameState =>
  getOfferedSpeeds().includes(state.speed) ? state : { ...state, speed: 1 }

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
    if (result.ok) this.state = result.state
    this.publish({ error: result.ok ? null : result.error })
    return result
  }

  save = (): void => {
    const saved = saveGame(this.state)
    this.publish(
      saved ? { saveStatus: 'saved', lastSavedAt: Date.now() } : { saveStatus: 'failed' },
    )
  }

  start(): void {
    if (this.stopFn) return
    this.lastFrameAt = performance.now()
    this.lastInputAt = this.lastFrameAt
    const onInput = () => {
      this.lastInputAt = performance.now()
    }
    const frameTimer = setInterval(this.frame, 1000 / UI_FPS)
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
      clearInterval(frameTimer)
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
    if (!this.state.afk.run && now - this.lastInputAt >= AFK_IDLE_MINUTES * 60_000) {
      const result = startAfk(this.state, 'idle')
      if (result.ok) this.state = result.state
    }

    this.accumulator += elapsed * this.state.speed
    while (this.accumulator >= TICK_DT) {
      this.state = runTick(this.state, TICK_DT)
      this.accumulator -= TICK_DT
    }
    this.publish({})
  }

  private publish(changes: Partial<Omit<GameSnapshot, 'state'>>): void {
    this.snapshot = { ...this.snapshot, ...changes, state: this.state }
    for (const listener of this.listeners) listener()
  }
}

export const gameStore = new GameStore()
