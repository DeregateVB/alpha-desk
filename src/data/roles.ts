import type { RoleDefinition, StaffRole } from '../types/game'

/**
 * Every job in the game, in the order of the staff tab. A new one needs its id
 * in `StaffRole`, an entry here and people in a file like `traders.ts`. What it
 * does then goes in a stage. Never rename an id or skill that has shipped.
 */
export const ROLES: Readonly<Record<StaffRole, RoleDefinition>> = {
  trader: {
    id: 'trader',
    plural: 'Traders',
    skills: ['execution', 'macroSense', 'riskControl', 'quant'],
    scopeWeights: {
      macro: { macroSense: 0.6, quant: 0.4 },
      sector: { macroSense: 0.3, quant: 0.4, execution: 0.3 },
      ticker: { execution: 0.6, quant: 0.4 },
    },
    xpModifier: 'traderXpMult',
  },
  analyst: {
    id: 'analyst',
    plural: 'Analysts',
    skills: ['research', 'macroModeling', 'valuation', 'quantResearch'],
    scopeWeights: {
      macro: { macroModeling: 0.7, quantResearch: 0.3 },
      sector: { research: 0.5, valuation: 0.3, quantResearch: 0.2 },
      ticker: { valuation: 0.6, research: 0.4 },
    },
    xpModifier: 'analystXpMult',
  },
}
