import { HORIZON_ERAS, type HorizonEra } from '../data/horizons'
import type { GameState } from '../types/game'
import { getReputation } from './firmPath'

/** The furthest open era that the firm is known well enough for. Nothing of it is saved. */
export function getHorizonEra(state: GameState, eras: readonly HorizonEra[] = HORIZON_ERAS): HorizonEra {
  const reputation = getReputation(state)
  return eras.reduce((best, era) => (era.isOpen && reputation >= era.reputation ? era : best), eras[0]!)
}
