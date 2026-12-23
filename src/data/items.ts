import type { PersonalItem } from '../types/game'

/**
 * What people keep from their time at work. Nothing is drawn by chance: an item
 * is earned once its feat has been counted often enough. Each one has a downside,
 * so that leaving it in the drawer can be right.
 *
 * Append new ones here. One can be deleted at any time.
 */
export const PERSONAL_ITEMS: readonly PersonalItem[] = [
  {
    id: 'old-umbrella',
    kind: 'item',
    name: 'Old umbrella',
    description: 'Bad markets no longer cost any sleep. Neither does curiosity.',
    feat: 'downturnDays',
    goal: 150,
    modifiers: { burnoutRateMult: 0.85, xpMult: 0.85 },
  },
  {
    id: 'stress-ball',
    kind: 'item',
    name: 'Stress ball',
    description: 'A reminder to slow down in time.',
    feat: 'burnouts',
    goal: 2,
    modifiers: { burnoutRateMult: 0.8, outputMult: 0.95 },
  },
  {
    id: 'fountain-pen',
    kind: 'item',
    name: 'Engraved fountain pen',
    description: 'For a veteran who works like one, and wants to be paid like one.',
    roles: ['analyst', 'riskOfficer', 'officeManager', 'hrManager'],
    feat: 'level',
    goal: 5,
    modifiers: { outputMult: 1.05, salaryMult: 1.25 },
  },
  {
    id: 'luxury-watch',
    kind: 'item',
    name: 'Luxury watch',
    description: 'Costs more than a car. The market takes them seriously, and so does payroll.',
    roles: ['trader'],
    feat: 'profit',
    goal: 25_000,
    modifiers: { outputMult: 1.05, salaryMult: 1.3 },
  },
  {
    id: 'fleece-vest',
    kind: 'item',
    name: 'Fleece vest',
    description: 'Cosy on long days at the desk. Everyone wears one, and everyone likes the same stocks.',
    roles: ['trader'],
    feat: 'closedTrades',
    goal: 150,
    modifiers: { burnoutRateMult: 0.85, temptationMult: 1.15 },
  },
  {
    id: 'trading-jacket',
    kind: 'item',
    name: 'Trading jacket',
    description: 'Loud colours, large orders, and a weakness for the next big story.',
    roles: ['trader'],
    feat: 'bigWins',
    goal: 5,
    modifiers: { bookLimitMult: 1.2, temptationMult: 1.25 },
  },
  {
    id: 'red-notebook',
    kind: 'item',
    name: 'Red notebook',
    description: 'Every painful trade is in it. Good against hype, bad for bold ideas.',
    roles: ['trader'],
    feat: 'bigLosses',
    goal: 5,
    modifiers: { temptationMult: 0.75, positionShareMult: 0.85 },
  },
  {
    id: 'press-pass',
    kind: 'item',
    name: 'Press pass',
    description: 'Opens doors for research, at any time of the night.',
    roles: ['analyst'],
    feat: 'rightStories',
    goal: 10,
    modifiers: { researchMult: 1.1, burnoutRateMult: 1.2 },
  },
  {
    id: 'fire-bell',
    kind: 'item',
    name: 'Fire bell',
    description: 'Rings earlier, and keeps everyone away for longer.',
    roles: ['riskOfficer'],
    feat: 'rightStops',
    goal: 10,
    modifiers: { cautionMult: 1.15, stopDaysMult: 1.25 },
  },
  {
    id: 'golden-broom',
    kind: 'item',
    name: 'Golden broom',
    description: 'Cleaners follow a good example. The example has its price.',
    roles: ['officeManager'],
    feat: 'cleanDays',
    goal: 250,
    modifiers: { cleaningMult: 1.15, salaryMult: 1.15 },
  },
]

export const ITEMS_BY_ID: ReadonlyMap<string, PersonalItem> = new Map(
  PERSONAL_ITEMS.map((item) => [item.id, item]),
)
