import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { createAccount, setAccount } from '../src/engine/accounts'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'

export function runDays(state: GameState, days: number): GameState {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
  return state
}

/** Adds a second pot of money that belongs to no system. */
export const withAccount = (state: GameState, id: string, cash: number): GameState =>
  setAccount(state, createAccount(id, id, cash))

/** Paths of numbers that are NaN or Infinity, which JSON would silently turn into null. */
export function findBrokenNumbers(value: unknown, path = ''): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [path]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, entry]) => findBrokenNumbers(entry, `${path}.${key}`))
}
