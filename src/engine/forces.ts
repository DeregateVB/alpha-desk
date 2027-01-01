import type { GameState, StockDefinition } from '../types/game'
import { commodityForces } from './commodities'
import { eventForces } from './events'
import { guidanceForces } from './guidance'
import { getRegime } from './macro'
import { mergerForces } from './mergers'
import { squeezeForces } from './shorting'

/**
 * Everything that pushes a stock, beyond its fair value and chance. This is the
 * modifier pipeline of the market: to let a system move prices, add a source.
 */
export interface StockForces {
  /** Added to the yearly log return. */
  driftAnnual: number
  volatilityMult: number
}

export interface CombinedForces extends StockForces {
  /** The drift of each source, to tell what moved a price. */
  drifts: Partial<Record<ForceSourceId, number>>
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

/** Plug in anything else that pushes a stock here. Scarce shares are part of the expected value. */
const FORCE_SOURCES = {
  regime: regimeForces,
  // Asked by name, because files that need each other may still be loading here.
  events: (state) => eventForces(state),
  merger: (state) => mergerForces(state),
  guidance: (state) => guidanceForces(state),
  squeeze: (state) => squeezeForces(state),
  commodities: (state) => commodityForces(state),
} satisfies Record<string, ForceSource>

export type ForceSourceId = keyof typeof FORCE_SOURCES
export const FORCE_SOURCE_IDS = Object.keys(FORCE_SOURCES) as ForceSourceId[]

/** The only place where forces are combined. */
export function getForces(state: GameState): (def: StockDefinition) => CombinedForces {
  const sources = Object.entries<ForceSource>(FORCE_SOURCES).map(
    ([id, source]) => [id as ForceSourceId, source(state)] as const,
  )
  return (def) => {
    const result: CombinedForces = { driftAnnual: 0, volatilityMult: 1, drifts: {} }
    for (const [id, source] of sources) {
      let drift = 0
      for (const { driftAnnual = 0, volatilityMult = 1 } of source(def)) {
        if (Number.isFinite(driftAnnual)) drift += driftAnnual
        if (Number.isFinite(volatilityMult)) result.volatilityMult *= volatilityMult
      }
      if (drift !== 0) result.drifts[id] = drift
      result.driftAnnual += drift
    }
    return result
  }
}
