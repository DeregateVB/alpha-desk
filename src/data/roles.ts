import type { RoleDefinition, StaffRole, StaffSkills } from '../types/game'

/** For a job without an assignment. */
const everywhere = (weights: StaffSkills) => ({ macro: weights, sector: weights, ticker: weights })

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
  riskOfficer: {
    id: 'riskOfficer',
    plural: 'Risk officers',
    skills: ['riskAnalysis', 'composure'],
    scopeWeights: everywhere({ riskAnalysis: 0.7, composure: 0.3 }),
    xpModifier: null,
    isPost: true,
  },
  officeManager: {
    id: 'officeManager',
    plural: 'Office managers',
    skills: ['organization', 'empathy'],
    scopeWeights: everywhere({ organization: 1 }),
    xpModifier: null,
    isPost: true,
  },
  hrManager: {
    id: 'hrManager',
    plural: 'HR managers',
    skills: ['judgment', 'empathy'],
    scopeWeights: everywhere({ judgment: 0.7, empathy: 0.3 }),
    xpModifier: null,
    isPost: true,
  },
  deskLeader: {
    id: 'deskLeader',
    plural: 'Desk leaders',
    skills: ['leadership', 'judgment'],
    scopeWeights: everywhere({ leadership: 0.7, judgment: 0.3 }),
    xpModifier: null,
    isPost: true,
    fromTeam: 3,
  },
  clientManager: {
    id: 'clientManager',
    plural: 'Client managers',
    skills: ['charm', 'judgment'],
    scopeWeights: everywhere({ charm: 0.6, judgment: 0.4 }),
    xpModifier: null,
    isPost: true,
    fromTeam: 3,
  },
  systemsEngineer: {
    id: 'systemsEngineer',
    plural: 'Systems engineers',
    skills: ['systems', 'judgment'],
    scopeWeights: everywhere({ systems: 0.7, judgment: 0.3 }),
    xpModifier: null,
    isPost: true,
    fromTeam: 4,
  },
  dealmaker: {
    id: 'dealmaker',
    plural: 'Dealmakers',
    skills: ['negotiation', 'judgment'],
    scopeWeights: everywhere({ negotiation: 0.5, judgment: 0.5 }),
    xpModifier: null,
    isPost: true,
    fromTeam: 4,
  },
}
