import type { MarketRegime } from '../types/game'

/**
 * Moods of the whole market. Each leads to `nextId` when its time is up, and a
 * new game starts in the first. Never rename or remove an id that has shipped.
 *
 * Drift times average length should cancel out over one full cycle, or prices
 * settle away from their base.
 */
export const REGIMES: readonly [MarketRegime, ...MarketRegime[]] = [
  {
    id: 'expansion',
    name: 'Expansion',
    description: 'Stocks drift upward and swings are normal.',
    tone: 'up',
    nextId: 'downturn',
    driftAnnual: 0.12,
    volatilityMult: 0.95,
    demandMult: 1.08,
    minDays: 120,
    maxDays: 300,
  },
  {
    id: 'downturn',
    name: 'Downturn',
    description: 'Stocks slide and swing harder. Inverse funds gain.',
    tone: 'down',
    nextId: 'expansion',
    driftAnnual: -0.28,
    volatilityMult: 1.3,
    demandMult: 0.98,
    minDays: 60,
    maxDays: 120,
  },
]

export const REGIMES_BY_ID: ReadonlyMap<string, MarketRegime> = new Map(
  REGIMES.map((regime) => [regime.id, regime]),
)
