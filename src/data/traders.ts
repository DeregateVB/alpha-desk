import type { StaffArchetype, StaffCandidate } from '../types/game'

/**
 * Append to add content. Never rename or remove an id that has shipped:
 * saves refer to people and archetypes by id.
 */
export const TRADER_ARCHETYPES: readonly StaffArchetype[] = [
  {
    id: 'junior-trader',
    role: 'trader',
    name: 'Junior Trader',
    description: 'Clean order entry. Best on a single ticker.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    bookLimit: 15_000,
  },
  {
    id: 'macro-trader',
    role: 'trader',
    name: 'Macro Trader',
    description: 'Reads the big picture. Best on the whole portfolio.',
    spriteId: 'staff-macro-trader',
    primarySkill: 'macroSense',
    bookLimit: 30_000,
  },
  {
    id: 'quant-trader',
    role: 'trader',
    name: 'Quant Trader',
    description: 'Trades by model. Solid on any assignment.',
    spriteId: 'staff-quant-trader',
    primarySkill: 'quant',
    bookLimit: 40_000,
  },
]

/** People who can be hired, cheapest first. */
export const TRADER_CANDIDATES: readonly StaffCandidate[] = [
  {
    id: 'trader-mina-park',
    role: 'trader',
    archetypeId: 'junior-trader',
    name: 'Mina Park',
    skills: { execution: 48, macroSense: 22, riskControl: 30, quant: 34 },
    hireCost: 1_800,
    salaryPerMinute: 16,
    potential: { limit: 72, guessAt: 0.3 },
    traits: ['quick-learner'],
  },
  {
    id: 'trader-tomas-reyes',
    role: 'trader',
    archetypeId: 'junior-trader',
    name: 'Tomas Reyes',
    skills: { execution: 56, macroSense: 30, riskControl: 18, quant: 40 },
    hireCost: 2_500,
    salaryPerMinute: 20,
    potential: { limit: 66, guessAt: 0.7 },
    traits: ['night-owl'],
  },
  {
    id: 'trader-ingrid-voss',
    role: 'trader',
    archetypeId: 'macro-trader',
    name: 'Ingrid Voss',
    skills: { execution: 38, macroSense: 64, riskControl: 52, quant: 36 },
    hireCost: 6_500,
    salaryPerMinute: 42,
    potential: { limit: 84, guessAt: 0.4 },
    traits: ['big-picture'],
  },
  {
    id: 'trader-dev-anand',
    role: 'trader',
    archetypeId: 'quant-trader',
    name: 'Dev Anand',
    skills: { execution: 58, macroSense: 40, riskControl: 60, quant: 74 },
    hireCost: 14_000,
    salaryPerMinute: 75,
    potential: { limit: 91, guessAt: 0.6 },
    traits: ['sceptic'],
  },
]
