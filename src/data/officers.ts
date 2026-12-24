import type { StaffArchetype, StaffCandidate } from '../types/game'

/**
 * People with a post of their own in the office: they look after the whole firm and
 * have no assignment. Never rename or remove an id that has shipped.
 */
export const OFFICER_ARCHETYPES: readonly StaffArchetype[] = [
  {
    id: 'risk-officer',
    role: 'riskOfficer',
    name: 'Risk Officer',
    description:
      'Refuses orders that look like a loss, and closes trades that look too dangerous. Takes a seat and pays off with a large team or weak traders. One is enough.',
    spriteId: 'staff-risk-officer',
    primarySkill: 'riskAnalysis',
  },
  {
    id: 'office-manager',
    role: 'officeManager',
    name: 'Office Manager',
    description:
      'Hires cleaners and looks after the team, so people last longer. Takes a seat and pays off in a large office. One is enough.',
    spriteId: 'staff-office-manager',
    primarySkill: 'organization',
  },
  {
    id: 'hr-manager',
    role: 'hrManager',
    name: 'HR Manager',
    description:
      'Invites the most promising people, talks to them and to your team, and finds out what they do not say: hidden perks and how far they can grow. A better one sees more and is wrong less often. One is enough.',
    spriteId: 'staff-hr-manager',
    primarySkill: 'judgment',
  },
]

/** People who can be hired, cheapest first in each job. */
export const OFFICER_CANDIDATES: readonly StaffCandidate[] = [
  {
    id: 'risk-piet-vermeer',
    role: 'riskOfficer',
    archetypeId: 'risk-officer',
    name: 'Piet Vermeer',
    skills: { riskAnalysis: 32, composure: 24 },
    hireCost: 1_800,
    salaryPerMinute: 14,
    potential: { limit: 70, guessAt: 0.6 },
    traits: ['modest'],
  },
  {
    id: 'risk-amara-osei',
    role: 'riskOfficer',
    archetypeId: 'risk-officer',
    name: 'Amara Osei',
    skills: { riskAnalysis: 54, composure: 48 },
    hireCost: 5_500,
    salaryPerMinute: 34,
    potential: { limit: 84, guessAt: 0.3 },
    traits: ['belt-and-braces'],
  },
  {
    id: 'risk-katrin-sommer',
    role: 'riskOfficer',
    archetypeId: 'risk-officer',
    name: 'Katrin Sommer',
    skills: { riskAnalysis: 78, composure: 70 },
    hireCost: 14_000,
    salaryPerMinute: 72,
    potential: { limit: 93, guessAt: 0.5 },
    traits: ['diligent'],
  },
  {
    id: 'office-benno-krall',
    role: 'officeManager',
    archetypeId: 'office-manager',
    name: 'Benno Krall',
    skills: { organization: 30, empathy: 34 },
    hireCost: 1_200,
    salaryPerMinute: 10,
    potential: { limit: 66, guessAt: 0.4 },
    traits: ['modest'],
  },
  {
    id: 'office-ines-duarte',
    role: 'officeManager',
    archetypeId: 'office-manager',
    name: 'Ines Duarte',
    skills: { organization: 52, empathy: 58 },
    hireCost: 3_800,
    salaryPerMinute: 24,
    potential: { limit: 80, guessAt: 0.7 },
    traits: ['spotless'],
  },
  {
    id: 'office-walter-ng',
    role: 'officeManager',
    archetypeId: 'office-manager',
    name: 'Walter Ng',
    skills: { organization: 80, empathy: 62 },
    hireCost: 9_500,
    salaryPerMinute: 48,
    potential: { limit: 92, guessAt: 0.5 },
    traits: ['expensive-taste'],
  },
  {
    id: 'hr-jonas-pohl',
    role: 'hrManager',
    archetypeId: 'hr-manager',
    name: 'Jonas Pohl',
    skills: { judgment: 28, empathy: 40 },
    hireCost: 1_200,
    salaryPerMinute: 10,
    potential: { limit: 68, guessAt: 0.5 },
    traits: ['modest'],
  },
  {
    id: 'hr-leila-haddad',
    role: 'hrManager',
    archetypeId: 'hr-manager',
    name: 'Leila Haddad',
    skills: { judgment: 54, empathy: 50 },
    hireCost: 3_800,
    salaryPerMinute: 24,
    potential: { limit: 82, guessAt: 0.3 },
    traits: ['takes-notes'],
  },
  {
    id: 'hr-greta-lindqvist',
    role: 'hrManager',
    archetypeId: 'hr-manager',
    name: 'Greta Lindqvist',
    skills: { judgment: 80, empathy: 68 },
    hireCost: 9_500,
    salaryPerMinute: 48,
    potential: { limit: 94, guessAt: 0.6 },
    traits: ['diligent'],
  },
]
