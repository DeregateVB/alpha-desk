import type { AnalystArchetype, AnalystCandidate } from '../types/game'

/**
 * Append to add content. Never rename or remove an id that has shipped:
 * saves refer to people and archetypes by id.
 */
export const ANALYST_ARCHETYPES: readonly AnalystArchetype[] = [
  {
    id: 'research-analyst',
    role: 'analyst',
    name: 'Research Analyst',
    description: 'Digs into companies. Best on a sector or ticker.',
    spriteId: 'staff-research-analyst',
    primarySkill: 'research',
  },
  {
    id: 'macro-strategist',
    role: 'analyst',
    name: 'Macro Strategist',
    description: 'Models the economy. Best on the whole portfolio.',
    spriteId: 'staff-macro-strategist',
    primarySkill: 'macroModeling',
  },
  {
    id: 'quant-researcher',
    role: 'analyst',
    name: 'Quant Researcher',
    description: 'Turns data into signals and speeds up automation.',
    spriteId: 'staff-quant-researcher',
    primarySkill: 'quantResearch',
  },
]

/** People who can be hired, cheapest first. */
export const ANALYST_CANDIDATES: readonly AnalystCandidate[] = [
  {
    id: 'analyst-omar-haddad',
    role: 'analyst',
    archetypeId: 'research-analyst',
    name: 'Omar Haddad',
    skills: { research: 46, macroModeling: 20, valuation: 42, quantResearch: 24 },
    hireCost: 2_200,
    salaryPerMinute: 18,
  },
  {
    id: 'analyst-lucia-ferrante',
    role: 'analyst',
    archetypeId: 'research-analyst',
    name: 'Lucia Ferrante',
    skills: { research: 60, macroModeling: 30, valuation: 58, quantResearch: 32 },
    hireCost: 5_000,
    salaryPerMinute: 34,
  },
  {
    id: 'analyst-henrik-lund',
    role: 'analyst',
    archetypeId: 'macro-strategist',
    name: 'Henrik Lund',
    skills: { research: 44, macroModeling: 68, valuation: 36, quantResearch: 48 },
    hireCost: 7_000,
    salaryPerMinute: 44,
  },
  {
    id: 'analyst-yuki-tanabe',
    role: 'analyst',
    archetypeId: 'quant-researcher',
    name: 'Yuki Tanabe',
    skills: { research: 56, macroModeling: 58, valuation: 50, quantResearch: 78 },
    hireCost: 13_000,
    salaryPerMinute: 70,
  },
]
