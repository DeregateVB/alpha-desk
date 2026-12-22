import { useSyncExternalStore } from 'react'
import { gameStore, type GameSnapshot } from '../engine/store'

/** The latest game snapshot. Re-renders at the UI frame rate. */
export function useGame(): GameSnapshot {
  return useSyncExternalStore(gameStore.subscribe, gameStore.getSnapshot)
}
