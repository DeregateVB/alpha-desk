import type { GameState, StockDefinition } from '../types/game'
import { eventForces } from './events'
import { getRegime } from './macro'

/**
 * Everything that pushes a stock, beyond its fair value and chance. This is the
 * modifier pipeline of the market: to let a system move prices, add a source.
 */
export interface StockForces {
  /** Added to the yearly log return. */
  driftAnnual: number
  volatilityMult: number
}

/** Reads the state once per tick, then answers for each stock. */
export type ForceSource = (
  state: GameState,
) => (def: StockDefinition) => readonly Partial<StockForces>[]

const regimeForces: ForceSource = (state) => {
  const { driftAnnual, volatilityMult } = getRegime(state)
  const forces = [{ driftAnnual, volatilityMult }]
  return () => forces
}

/** Plug supply and demand from large orders, or the factory company, in here. */
const FORCE_SOURCES: readonly ForceSource[] = [regimeForces, eventForces]

/** The only place where forces are combined. */
export function getForces(state: GameState): (def: StockDefinition) => StockForces {
  const sources = FORCE_SOURCES.map((source) => source(state))
  return (def) => {
    const result: StockForces = { driftAnnual: 0, volatilityMult: 1 }
    for (const source of sources) {
      for (const { driftAnnual = 0, volatilityMult = 1 } of source(def)) {
        if (Number.isFinite(driftAnnual)) result.driftAnnual += driftAnnual
        if (Number.isFinite(volatilityMult)) result.volatilityMult *= volatilityMult
      }
    }
    return result
  }
}
