import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { createAccount, setAccount } from '../src/engine/accounts'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'

export function runDays(state: GameState, days: number): GameState {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
  return state
}

/** Adds a second pot of money, the way a hedge fund will. */
export const withAccount = (state: GameState, id: string, cash: number): GameState =>
  setAccount(state, createAccount(id, id, cash))
