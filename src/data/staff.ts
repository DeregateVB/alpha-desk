import type { StaffArchetype } from '../types/game'

/** Placeholder content: previewed in the UI, not hireable yet. */
export const STAFF_ARCHETYPES: readonly StaffArchetype[] = [
  {
    id: 'junior-trader',
    role: 'trader',
    name: 'Junior Trader',
    description: 'Works one asset and gets better fills with experience.',
    spriteId: 'staff-junior-trader',
    hireCost: 2_500,
    salaryPerMinute: 20,
  },
  {
    id: 'research-analyst',
    role: 'analyst',
    name: 'Research Analyst',
    description: 'Spots macro events before they reach the market.',
    spriteId: 'staff-research-analyst',
    hireCost: 4_000,
    salaryPerMinute: 30,
  },
]
