import type {
  AnalystSkill,
  AssignmentScope,
  GameModifiers,
  StaffArchetype,
  StaffCandidate,
  StaffSkill,
  TraderSkill,
} from '../types/game'
import { ANALYST_ARCHETYPES, ANALYST_CANDIDATES } from './analysts'
import { TRADER_ARCHETYPES, TRADER_CANDIDATES } from './traders'

/** Data shared by all roles. People are in `traders.ts` and `analysts.ts`. */

export const STAFF_CANDIDATES: readonly StaffCandidate[] = [
  ...TRADER_CANDIDATES,
  ...ANALYST_CANDIDATES,
]

export const CANDIDATES_BY_ID: ReadonlyMap<string, StaffCandidate> = new Map(
  STAFF_CANDIDATES.map((candidate) => [candidate.id, candidate]),
)

export const ARCHETYPES_BY_ID: ReadonlyMap<string, StaffArchetype> = new Map(
  [...TRADER_ARCHETYPES, ...ANALYST_ARCHETYPES].map((archetype) => [archetype.id, archetype]),
)

export const SKILL_LABELS: Readonly<Record<StaffSkill, string>> = {
  execution: 'Execution',
  macroSense: 'Macro sense',
  riskControl: 'Risk control',
  quant: 'Quant',
  research: 'Research',
  macroModeling: 'Macro modeling',
  valuation: 'Valuation',
  quantResearch: 'Quant research',
}

/**
 * Global bonus of one person at skill 100 and full output. For `...Mult` keys
 * this is the change from 1, so -0.15 means 15% less. Offsets are absolute.
 */
export const SKILL_BUFFS: Readonly<Record<StaffSkill, Partial<GameModifiers>>> = {
  execution: { slippageMult: -0.15 },
  macroSense: { macroLeadTimeTicks: 40 },
  riskControl: { burnoutRateMult: -0.1 },
  quant: { feeMult: -0.1, automationTickSpeedMult: 0.1 },
  research: { traderXpMult: 0.2, analystXpMult: 0.2 },
  macroModeling: { macroLeadTimeTicks: 100 },
  valuation: { feeMult: -0.1 },
  quantResearch: { automationTickSpeedMult: 0.2 },
}

/** Which skills decide the result on each scope. Weights sum to 1. */
export const TRADER_SCOPE_WEIGHTS: Readonly<
  Record<AssignmentScope, Partial<Record<TraderSkill, number>>>
> = {
  macro: { macroSense: 0.6, quant: 0.4 },
  sector: { macroSense: 0.3, quant: 0.4, execution: 0.3 },
  ticker: { execution: 0.6, quant: 0.4 },
}

export const ANALYST_SCOPE_WEIGHTS: Readonly<
  Record<AssignmentScope, Partial<Record<AnalystSkill, number>>>
> = {
  macro: { macroModeling: 0.7, quantResearch: 0.3 },
  sector: { research: 0.5, valuation: 0.3, quantResearch: 0.2 },
  ticker: { valuation: 0.6, research: 0.4 },
}

/** A narrow assignment covers less of the portfolio, but works it better. */
export const SCOPE_FOCUS: Readonly<Record<AssignmentScope, number>> = {
  macro: 0.9,
  sector: 1.05,
  ticker: 1.2,
}
