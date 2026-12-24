import type { StaffArchetype, StaffCandidate } from '../types/game'

/**
 * Append to add content. Never rename or remove an id that has shipped:
 * saves refer to people and archetypes by id.
 */
export const TRADER_ARCHETYPES: readonly StaffArchetype[] = [
  {
    id: 'intern',
    role: 'trader',
    name: 'Intern',
    description: 'Asks for almost nothing, knows almost nothing, and wants to learn.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    isFirstJob: true,
    bookLimit: 48_000,
  },
  {
    id: 'junior-trader',
    role: 'trader',
    name: 'Junior Trader',
    description: 'Clean order entry. Best on a single ticker.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    bookLimit: 60_000,
  },
  {
    id: 'macro-trader',
    role: 'trader',
    name: 'Macro Trader',
    description: 'Reads the big picture. Best on the whole portfolio.',
    spriteId: 'staff-macro-trader',
    primarySkill: 'macroSense',
    bookLimit: 80_000,
  },
  {
    id: 'quant-trader',
    role: 'trader',
    name: 'Quant Trader',
    description: 'Trades by model. Solid on any assignment.',
    spriteId: 'staff-quant-trader',
    primarySkill: 'quant',
    bookLimit: 96_000,
  },
  {
    id: 'day-trader',
    role: 'trader',
    name: 'Day Trader',
    description: 'Hops on every story and is out again before others have read it. Great with skill, a money burner without.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    bookLimit: 48_000,
    nature: {
      modifiers: { lookMult: 0.15, outputMult: 0.88, slipMult: 2, positionShareMult: 0.6, burnoutRateMult: 1.4 },
      leanings: { hold: -0.4 },
      ability: 'onTheWire',
    },
  },
]

/**
 * Models of the first person of a new firm, who is made up anew in each game. They cost nothing to hire and wait
 * forever, so a firm without money can always find somebody. Each starts with another talent.
 */
export const INTERNS: readonly StaffCandidate[] = [
  {
    id: 'intern-lotte-behrens',
    role: 'trader',
    archetypeId: 'intern',
    name: 'Lotte Behrens',
    skills: { execution: 18, macroSense: 14, riskControl: 34, quant: 20 },
    hireCost: 0,
    salaryPerMinute: 4,
    potential: { limit: 74, guessAt: 0.5 },
    traits: ['steady'],
  },
  {
    id: 'intern-milan-kovar',
    role: 'trader',
    archetypeId: 'intern',
    name: 'Milan Kovar',
    skills: { execution: 12, macroSense: 32, riskControl: 12, quant: 20 },
    hireCost: 0,
    salaryPerMinute: 4,
    potential: { limit: 80, guessAt: 0.5 },
    traits: ['big-picture'],
  },
  {
    id: 'intern-noor-haddad',
    role: 'trader',
    archetypeId: 'intern',
    name: 'Noor Haddad',
    skills: { execution: 16, macroSense: 12, riskControl: 18, quant: 34 },
    hireCost: 0,
    salaryPerMinute: 5,
    potential: { limit: 77, guessAt: 0.5 },
    traits: ['sceptic'],
  },
]

/** What they tell on the first day, one of these by chance. It fits what they are good at. */
export const INTERN_STORIES: Readonly<Record<string, readonly string[]>> = {
  'intern-lotte-behrens': [
    'Counted the till in the family bakery. Careful with the money of others.',
    'Worked as a lifeguard for three summers. Looks for the way out before going in.',
    'Kept the books of the football club. Not a cent was ever missing.',
  ],
  'intern-milan-kovar': [
    'Reads every paper on the train. Has an opinion on everything, and some of them are right.',
    'Travelled for a year and asked everyone what things cost.',
    'Listens to the news in four languages. Always knows what people worry about.',
  ],
  'intern-noor-haddad': [
    'Wrote a price tracker for used bikes at school. Trusts numbers more than people.',
    'Plays chess at night and remembers every game.',
    'Predicted the weather for the whole village. Was right more often than the radio.',
  ],
}

/** Models of the people who can be hired, cheapest first. */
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
  {
    id: 'trader-kai-lindqvist',
    role: 'trader',
    archetypeId: 'day-trader',
    name: 'Kai Lindqvist',
    skills: { execution: 62, macroSense: 34, riskControl: 28, quant: 40 },
    hireCost: 3_200,
    salaryPerMinute: 24,
    potential: { limit: 82, guessAt: 0.6 },
    traits: ['night-owl'],
  },
]
