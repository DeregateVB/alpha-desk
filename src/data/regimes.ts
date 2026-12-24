import { lasts } from './pace'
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
    minDays: lasts('long', 0.6),
    maxDays: lasts('long', 1.2),
  },
  {
    id: 'downturn',
    name: 'Downturn',
    description: 'Stocks slide and swing harder. Inverse funds gain.',
    tone: 'down',
    nextId: 'expansion',
    driftAnnual: -0.27,
    volatilityMult: 1.3,
    demandMult: 0.98,
    minDays: lasts('long', 0.3),
    maxDays: lasts('long', 0.5),
  },
]

export const REGIMES_BY_ID: ReadonlyMap<string, MarketRegime> = new Map(
  REGIMES.map((regime) => [regime.id, regime]),
)
