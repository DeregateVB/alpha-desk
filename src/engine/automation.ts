import type { GameModifiers, GameState } from '../types/game'

/**
 * Stub. Later: evaluate `state.automationRules` by ascending priority and trade
 * through `buyAsset` / `sellAsset`, so rules pay the same costs as the player.
 */
export function runAutomation(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  return state
}
