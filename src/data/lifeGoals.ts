import type { LeaningId } from '../engine/decision'
import type { LifeGoal, LifeGoalId } from '../types/game'
import { STUDY_SAVINGS } from './config'
import { lasts } from './pace'

/**
 * What people can want from life. Here is how a goal pulls at their decisions and its words.
 * `lifeGoalKinds.ts` says who would want it and how it is counted. One can be deleted at any
 * time, and whoever had it looks for another one.
 */
export interface LifeGoalDefinition {
  id: LifeGoalId
  who: 'trader' | 'chief'
  /** For the wiki, where it is about nobody in particular. */
  name: string
  title: (goal: Pick<LifeGoal, 'aboutName' | 'target'>) => string
  /** After their name, where there is little room. */
  short: (goal: Pick<LifeGoal, 'aboutName' | 'target'>) => string
  /** What they do differently because of it. */
  effect: string
  leanings?: Readonly<Partial<Record<LeaningId, number>>>
  /** Added to the burnout at which they take a break. */
  worksLonger?: number
  /** Market days until they give up. */
  patience: number
  /** What is counted. */
  unit: 'money' | 'share' | 'gain' | 'count' | 'level' | 'skill' | 'days'
}

export const LIFE_GOALS: readonly LifeGoalDefinition[] = [
  {
    id: 'expert',
    who: 'trader',
    name: 'Know everything about an industry',
    title: ({ aboutName }) => `Know everything about ${aboutName}`,
    short: ({ aboutName }) => `expert in ${aboutName}`,
    effect: 'Would rather work in that industry than anywhere else.',
    leanings: { dream: 1 },
    patience: lasts('veryLong', 0.5),
    unit: 'share',
  },
  {
    id: 'bigWin',
    who: 'trader',
    name: 'One trade that people talk about',
    title: () => 'Make one trade that people talk about',
    short: () => 'one big trade',
    effect: 'Holds on to trades longer and hopes for more.',
    leanings: { hold: 0.45 },
    patience: lasts('long', 1.5),
    unit: 'gain',
  },
  {
    id: 'streak',
    who: 'trader',
    name: 'Good trades in a row',
    title: ({ target }) => `Make ${target} good trades in a row`,
    short: ({ target }) => `${target} good in a row`,
    effect: 'Takes gains early, and hates to sell at a loss.',
    leanings: { hold: -0.4, comeback: 0.8 },
    patience: lasts('long', 3),
    unit: 'count',
  },
  {
    id: 'earn',
    who: 'trader',
    name: 'Bring a lot of money',
    title: () => 'Bring more money than ever',
    short: () => 'more money',
    effect: 'Works longer before a break, and comes back more tired.',
    worksLonger: 0.1,
    patience: lasts('long', 1.5),
    unit: 'money',
  },
  {
    id: 'rival',
    who: 'trader',
    name: 'Do better than a colleague',
    title: ({ aboutName }) => `Do better than ${aboutName}`,
    short: ({ aboutName }) => `beat ${aboutName}`,
    effect: 'Buys what they would leave alone on a calmer day.',
    leanings: { bold: 0.5 },
    patience: lasts('medium', 3),
    unit: 'money',
  },
  {
    id: 'mentor',
    who: 'trader',
    name: 'Make a real trader of somebody',
    title: ({ aboutName }) => `Make a real trader of ${aboutName}`,
    short: ({ aboutName }) => `teach ${aboutName}`,
    effect: 'Teaches them, and has a little less time for trades.',
    patience: lasts('long', 3),
    unit: 'level',
  },
  {
    id: 'study',
    who: 'trader',
    name: 'Pay for a course alone',
    title: ({ aboutName }) => `Save up for a course: ${aboutName}`,
    short: ({ aboutName }) => String(aboutName).toLowerCase(),
    effect: `Puts ${Math.round(STUDY_SAVINGS * 100)}% of the wage aside and pays for it alone. If you pay for it, they have what they wanted.`,
    patience: lasts('veryLong', 0.5),
    unit: 'money',
  },
  {
    id: 'raiseStar',
    who: 'chief',
    name: 'Raise a star',
    title: () => 'Raise a star of our own',
    short: () => 'raise a star',
    effect: 'Prefers young people with a lot of room to grow.',
    leanings: { young: 0.6 },
    patience: lasts('veryLong', 0.5),
    unit: 'skill',
  },
  {
    id: 'record',
    who: 'chief',
    name: 'The best result ever',
    title: () => 'Lead the team to its best result ever',
    short: () => 'best result',
    effect: 'Takes a chance on people, and replaces them sooner.',
    leanings: { bold: 0.5, loyal: -0.3 },
    patience: lasts('long', 3),
    unit: 'money',
  },
  {
    id: 'together',
    who: 'chief',
    name: 'Keep the team together',
    title: () => 'Keep everybody in the team',
    short: () => 'keep the team',
    effect: 'Replaces nobody without a very good reason.',
    leanings: { loyal: 0.6 },
    patience: lasts('veryLong', 0.5),
    unit: 'days',
  },
]

export const LIFE_GOALS_BY_ID: ReadonlyMap<string, LifeGoalDefinition> = new Map(LIFE_GOALS.map((goal) => [goal.id, goal]))
