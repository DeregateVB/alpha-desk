import type { StaffArchetype, StaffCandidate } from '../types/game'

/** What makes someone a day trader, from the first day on. */
const DAY_TRADER_NATURE: StaffArchetype['nature'] = {
  modifiers: { lookMult: 0.15, outputMult: 0.88, slipMult: 2, positionShareMult: 0.6, burnoutRateMult: 1.4 },
  leanings: { hold: -0.4 },
  ability: 'onTheWire',
}

/**
 * Lives by the mood of the whole market: few, large and long trades, often funds and big companies, while
 * things go well, and mostly cash while they do not. Knows little about a single company.
 */
const MACRO_TRADER_NATURE: StaffArchetype['nature'] = {
  modifiers: { lookMult: 1.5, positionShareMult: 1.4, burnoutRateMult: 0.85, tickerFocusMult: 0.75, breadthMult: 0.85, channelMult: 0.75 },
  leanings: { funds: 1.6, big: 0.4, hold: 0.5 },
  sees: { market: 25, chains: 15, value: -8, reports: -8, news: -8 },
  parts: [
    { when: 'marketUp', leanings: { bold: 0.4 } },
    { when: 'marketDown', modifiers: { positionShareMult: 0.5 }, leanings: { bold: -0.6, hold: -0.9 } },
  ],
}

/**
 * Lives by numbers: many small trades side by side, whatever the model calls cheap, and out again once the
 * gain is there. No stock is ever personal, and stories mean nothing to them.
 */
const QUANT_TRADER_NATURE: StaffArchetype['nature'] = {
  modifiers: { lookMult: 0.5, positionShareMult: 0.4, temptationMult: 0.3, tickerFocusMult: 0.85, breadthMult: 1.25, channelMult: 1.25 },
  leanings: { run: -0.5 },
  sees: { value: 12, reports: 8, news: -25, tips: -20, market: -8 },
  ability: 'byModel',
}

/**
 * Buys companies that pay, and then lets them pay. Calm, slow and hard to fool, but late to every party:
 * news and good times mean little to them, and nothing makes them rich quickly.
 */
const DIVIDEND_TRADER_NATURE: StaffArchetype['nature'] = {
  modifiers: { lookMult: 1.4, burnoutRateMult: 0.7, temptationMult: 0.5, channelMult: 0.75 },
  leanings: { income: 1, hold: 0.6, bold: -0.15 },
  sees: { income: 25, value: 10, bankruptcy: 10, market: -10, news: -15, reports: -5 },
}

/**
 * Bets on rises and falls with calls and puts, beside small trades with shares. The only one who can
 * earn when a price falls. A wrong guess costs most of the bet, so without skill it is a slow leak.
 */
const OPTIONS_TRADER_NATURE: StaffArchetype['nature'] = {
  modifiers: { lookMult: 0.8, positionShareMult: 0.6, burnoutRateMult: 1.3, temptationMult: 1.2 },
  leanings: { bold: 0.4, income: -0.4 },
  sees: { news: 8, reports: 8, income: -20, value: -6 },
  ability: 'tradesOptions',
}

/** At home in one industry, where they beat everybody of the same skill. Lost on the market as a whole. */
const SECTOR_SPECIALIST_NATURE: StaffArchetype['nature'] = {
  modifiers: { sectorFocusMult: 1.15, macroFocusMult: 0.75, lookMult: 1.15 },
  leanings: { funds: -0.6 },
  sees: { reports: 12, contracts: 12, chains: 6, market: -15 },
}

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
    firstJob: {
      heading: 'Takes their time',
      text: 'Studies a stock before buying it, then holds on for minutes. Few trades, and each one counts. Calmer to watch, and tires slowly.',
    },
    bookLimit: 24_000,
  },
  {
    id: 'day-trading-intern',
    role: 'trader',
    name: 'Day Trading Intern',
    description: 'Wants to be in and out before anyone else has noticed. Has quick hands and a lot to learn.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    firstJob: {
      heading: 'Trades fast',
      text: 'Jumps on every bit of news and is soon out again. Many small trades, so there is always something to see. Each trade costs a little, and they tire sooner.',
    },
    bookLimit: 19_000,
    nature: DAY_TRADER_NATURE,
  },
  {
    id: 'junior-trader',
    role: 'trader',
    name: 'Junior Trader',
    description: 'An all-rounder without fixed habits. Best on a single stock.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    bookLimit: 30_000,
  },
  {
    id: 'macro-trader',
    role: 'trader',
    name: 'Macro Trader',
    description: 'Bets on the mood of the whole market: a few large trades, held long, often funds and big companies. Goes into cash when the market falls. Weak on single companies.',
    spriteId: 'staff-macro-trader',
    primarySkill: 'macroSense',
    bookLimit: 40_000,
    nature: MACRO_TRADER_NATURE,
  },
  {
    id: 'quant-trader',
    role: 'trader',
    name: 'Quant Trader',
    description: 'Trades by model: many small trades side by side, bought when cheap and sold once the gain is there. Never falls in love with a stock, but is blind to news.',
    spriteId: 'staff-quant-trader',
    primarySkill: 'quant',
    bookLimit: 46_000,
    nature: QUANT_TRADER_NATURE,
  },
  {
    id: 'day-trader',
    role: 'trader',
    name: 'Day Trader',
    description: 'Hops on every story and is out again before others have read it. Great with skill, a money burner without.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    bookLimit: 24_000,
    nature: DAY_TRADER_NATURE,
  },
  {
    id: 'dividend-trader',
    role: 'trader',
    name: 'Dividend Trader',
    description: 'Looks for companies that pay well and keeps them for long. Calm, hard to fool and slow to tire. Misses quick chances and most of the news.',
    spriteId: 'staff-macro-trader',
    primarySkill: 'riskControl',
    bookLimit: 40_000,
    nature: DIVIDEND_TRADER_NATURE,
  },
  {
    id: 'options-trader',
    role: 'trader',
    name: 'Options Trader',
    description: 'Bets on rises and falls with calls and puts, and buys a few shares beside that. Can earn when prices fall. Many bets end at nothing, so only skill pays.',
    spriteId: 'staff-quant-trader',
    primarySkill: 'quant',
    bookLimit: 30_000,
    nature: OPTIONS_TRADER_NATURE,
  },
  {
    id: 'sector-specialist',
    role: 'trader',
    name: 'Industry Specialist',
    description: 'Knows the companies of an industry and who depends on whom. Strong on one industry, weak on the whole market, and surprised when good times end.',
    spriteId: 'staff-junior-trader',
    primarySkill: 'execution',
    bookLimit: 36_000,
    nature: SECTOR_SPECIALIST_NATURE,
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
    potential: { limit: 60, guessAt: 0.5 },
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
    potential: { limit: 64, guessAt: 0.5 },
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
    potential: { limit: 62, guessAt: 0.5 },
    traits: ['sceptic'],
  },
  {
    id: 'intern-suri-okafor',
    role: 'trader',
    archetypeId: 'day-trading-intern',
    name: 'Suri Okafor',
    skills: { execution: 36, macroSense: 22, riskControl: 12, quant: 14 },
    hireCost: 0,
    salaryPerMinute: 4,
    potential: { limit: 62, guessAt: 0.5 },
    traits: ['night-owl'],
  },
  {
    id: 'intern-felix-brandt',
    role: 'trader',
    archetypeId: 'day-trading-intern',
    name: 'Felix Brandt',
    skills: { execution: 32, macroSense: 12, riskControl: 28, quant: 12 },
    hireCost: 0,
    salaryPerMinute: 4,
    potential: { limit: 62, guessAt: 0.5 },
    traits: ['steady'],
  },
]

/** How many of each type ask for the first job. If there are more models, chance picks who comes to the desk. */
export const FIRST_CHOICES_PER_TYPE = 2

/** What they tell on the first day, one of these by chance. It fits what they are good at. */
export const INTERN_STORIES: Readonly<Record<string, readonly string[]>> = {
  'intern-lotte-behrens': [
    'Counted the till in the family bakery. Careful with the money of others.',
    'Worked as a lifeguard for three summers. Looks for the way out before going in.',
    'Kept the books of the football club. Not a cent was ever missing.',
  ],
  'intern-milan-kovar': [
    'Reads every paper on the train. Has an opinion on everything, and some of them are right.',
    'Travelled the world and asked everyone what things cost.',
    'Listens to the news in four languages. Always knows what people worry about.',
  ],
  'intern-noor-haddad': [
    'Wrote a price tracker for used bikes at school. Trusts numbers more than people.',
    'Plays chess at night and remembers every game.',
    'Predicted the weather for the whole village. Was right more often than the radio.',
  ],
  'intern-suri-okafor': [
    'Sold concert tickets outside the arena. Knew the right price a minute before everyone else.',
    'Answers messages before the phone has stopped ringing. Cannot sit still when something happens.',
    'Worked at the fish market, where everything has to be gone by noon.',
  ],
  'intern-felix-brandt': [
    'Played table tennis for the city. Decides fast, and forgets a lost point at once.',
    'Rode as a bike courier for two years. Always quick, and never had a crash.',
    'Traded cards in every school break. Small wins, and home with more than before.',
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
  {
    id: 'trader-elsa-winther',
    role: 'trader',
    archetypeId: 'dividend-trader',
    name: 'Elsa Winther',
    skills: { execution: 40, macroSense: 38, riskControl: 62, quant: 44 },
    hireCost: 5_200,
    salaryPerMinute: 34,
    potential: { limit: 80, guessAt: 0.5 },
    traits: ['steady'],
  },
  {
    id: 'trader-ravi-menon',
    role: 'trader',
    archetypeId: 'options-trader',
    name: 'Ravi Menon',
    skills: { execution: 50, macroSense: 46, riskControl: 30, quant: 64 },
    hireCost: 7_800,
    salaryPerMinute: 48,
    potential: { limit: 86, guessAt: 0.5 },
    traits: ['night-owl'],
  },
  {
    id: 'trader-nadia-brook',
    role: 'trader',
    archetypeId: 'sector-specialist',
    name: 'Nadia Brook',
    skills: { execution: 60, macroSense: 30, riskControl: 44, quant: 48 },
    hireCost: 5_800,
    salaryPerMinute: 38,
    potential: { limit: 83, guessAt: 0.4 },
    traits: ['quick-learner'],
  },
]
