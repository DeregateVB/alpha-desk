import type { SectorDefinition } from '../types/game'

/**
 * Every sector that a stock can belong to. Append to add content. Never rename
 * or remove an id that has shipped: assignments and rules refer to it.
 */
export const SECTORS: readonly SectorDefinition[] = [
  { id: 'Technology', volatility: 0.16 },
  { id: 'Energy', volatility: 0.14 },
  { id: 'Healthcare', volatility: 0.1 },
]
