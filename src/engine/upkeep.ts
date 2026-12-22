import type { GameModifiers, GameState } from '../types/game'

/** Total running costs per minute at 1x. Later: salaries + rent + gear upkeep. */
export function getUpkeepPerMinute(_state: GameState, _mods: GameModifiers): number {
  return 0
}

/** Stub. Later: charge `getUpkeepPerMinute` pro rata for `dt`. */
export function processUpkeep(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  return state
}
