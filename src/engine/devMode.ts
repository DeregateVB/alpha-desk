import { DEV_GAME_SPEEDS, GAME_SPEEDS } from '../data/config'
import type { GameSpeed, GameState } from '../types/game'

/** Dev mode is for testing and is on while the address contains `?dev`. */
export const isDevMode = (): boolean =>
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('dev')

/** The speeds that the player can pick. */
export const getOfferedSpeeds = (): readonly GameSpeed[] =>
  isDevMode() ? DEV_GAME_SPEEDS : GAME_SPEEDS

/** A save from dev mode may run too fast for a normal game. */
export const withOfferedSpeed = (state: GameState): GameState =>
  getOfferedSpeeds().includes(state.speed) ? state : { ...state, speed: 1 }
