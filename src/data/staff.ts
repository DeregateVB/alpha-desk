import { lastsTicks } from './pace'
import type {
  AssignmentScope,
  GameModifiers,
  StaffArchetype,
  StaffCandidate,
  StaffSkill,
} from '../types/game'
import { ANALYST_ARCHETYPES, ANALYST_CANDIDATES } from './analysts'
import { OFFICER_ARCHETYPES, OFFICER_CANDIDATES } from './officers'
import { INTERNS, TRADER_ARCHETYPES, TRADER_CANDIDATES } from './traders'

/**
 * Data shared by all roles. Roles are in `roles.ts`, people in `traders.ts`,
 * `analysts.ts` and `officers.ts`.
 */

/** Models. The engine makes up the people of a game from them, see `applicants.ts`. */
export const STAFF_CANDIDATES: readonly StaffCandidate[] = [
  ...TRADER_CANDIDATES,
  ...ANALYST_CANDIDATES,
  ...OFFICER_CANDIDATES,
  ...INTERNS,
]

export const CANDIDATES_BY_ID: ReadonlyMap<string, StaffCandidate> = new Map(
  STAFF_CANDIDATES.map((candidate) => [candidate.id, candidate]),
)

/** The perk that everyone of a type has, such as the pace of a day trader. */
export const getNatureId = (archetypeId: string): string => `type:${archetypeId}`

export const ARCHETYPES_BY_ID: ReadonlyMap<string, StaffArchetype> = new Map(
  [...TRADER_ARCHETYPES, ...ANALYST_ARCHETYPES, ...OFFICER_ARCHETYPES].map((archetype) => [
    archetype.id,
    archetype,
  ]),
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
  riskAnalysis: 'Risk analysis',
  composure: 'Composure',
  organization: 'Organization',
  empathy: 'Empathy',
  judgment: 'Judge of people',
  leadership: 'Leadership',
  charm: 'Charm',
  negotiation: 'Negotiation',
  systems: 'Systems',
}

/** What each skill is good for, for the hints and the wiki. Bonuses for the firm are in `SKILL_BUFFS`. */
export const SKILL_NOTES: Readonly<Record<StaffSkill, string>> = {
  execution: 'Places orders without losing money on the way. Counts most on a single stock.',
  macroSense: 'Feels where the whole market is going. Counts most on the whole portfolio.',
  riskControl: 'Spreads money over several stocks instead of betting it all on one.',
  quant: 'Works with numbers and models. Helps on every assignment.',
  research: 'Digs up facts about companies. Counts most on a sector, for news and for hidden gems.',
  macroModeling: 'Works out what comes next for the whole market. Counts most there, and for news.',
  valuation: 'Knows what a company is really worth. Counts most on a single stock, and for hidden gems.',
  quantResearch: 'Finds patterns in the numbers. Helps on the whole portfolio and on a sector.',
  riskAnalysis: 'Tells dangerous trades from harmless ones.',
  composure: 'Stays calm after a fall, instead of closing good trades in a panic.',
  organization: 'Keeps the office clean with just enough cleaners.',
  empathy: 'Notices who needs a break, so that everyone tires more slowly.',
  judgment: 'Sees what people do not say, and is wrong about them less often.',
  leadership: 'Gets more out of traders: they handle more money and learn faster.',
  negotiation: 'Finds sellers and gets a better price from them.',
  systems: 'Builds machines that place orders, and programs for traders and rules.',
  charm: 'Gets clients to come, to pay more and to be patient.',
}

/**
 * Global bonus of one person at top skill and full output. For `...Mult` keys
 * this is the change from 1, so -0.15 means 15% less. Offsets are absolute.
 */
export const SKILL_BUFFS: Readonly<Record<StaffSkill, Partial<GameModifiers>>> = {
  execution: { slippageMult: -0.15 },
  macroSense: { macroLeadTimeTicks: lastsTicks('short', 0.33) },
  riskControl: { burnoutRateMult: -0.1 },
  quant: { feeMult: -0.1, automationTickSpeedMult: 0.1 },
  research: { traderXpMult: 0.2, analystXpMult: 0.2 },
  macroModeling: { macroLeadTimeTicks: lastsTicks('short', 0.8) },
  valuation: { feeMult: -0.1 },
  quantResearch: { automationTickSpeedMult: 0.2 },
  // These two count in what a risk officer decides, and organization in how clean the office is.
  riskAnalysis: {},
  composure: {},
  organization: {},
  empathy: { burnoutRateMult: -0.1 },
  // Counts in how much an HR manager finds out about people.
  judgment: {},
  // Counts in what the attention of a desk leader is worth.
  leadership: {},
  // Counts in what a client manager gets out of clients.
  charm: {},
  // Counts in what a dealmaker pays.
  negotiation: {},
  // Counts in the machines and programs of a systems engineer.
  systems: {},
}

/** A narrow assignment covers less of the portfolio, but works it better. */
export const SCOPE_FOCUS: Readonly<Record<AssignmentScope, number>> = {
  macro: 0.9,
  sector: 1.05,
  ticker: 1.2,
}
