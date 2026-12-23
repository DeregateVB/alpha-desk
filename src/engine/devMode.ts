import { DEV_GAME_SPEEDS, GAME_SPEEDS } from '../data/config'
import type { GameSpeed, GameState } from '../types/game'
import { getSwitchedOff, setSwitchedOff } from './switches'
import { flipSwitch, readSwitches } from './switchList'

/** Dev mode is for testing and is on while the address contains `?dev`. */
export const isDevMode = (): boolean =>
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('dev')

/** The speeds that the player can pick. */
export const getOfferedSpeeds = (): readonly GameSpeed[] =>
  isDevMode() ? DEV_GAME_SPEEDS : GAME_SPEEDS

/** A save from dev mode may run too fast for a normal game. */
export const withOfferedSpeed = (state: GameState): GameState =>
  getOfferedSpeeds().includes(state.speed) ? state : { ...state, speed: 1 }

const SWITCHES_KEY = 'alpha-desk:dev-switches'

/** What was turned off in dev mode stays off there, and never counts in a normal game. */
export function startSwitches(): void {
  const saved = isDevMode() ? localStorage.getItem(SWITCHES_KEY) : null
  if (saved !== null) setSwitchedOff(readSwitches(saved))
}

/** Turns one switch the other way, or all back to how players have them. Returns what is off now. */
export function changeSwitch(key: string | null): string[] {
  if (key === null) setSwitchedOff()
  else setSwitchedOff(flipSwitch(key))
  const off = getSwitchedOff()
  localStorage.setItem(SWITCHES_KEY, JSON.stringify(off))
  return off
}
