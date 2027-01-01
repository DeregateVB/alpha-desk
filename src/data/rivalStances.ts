import { goalPrice } from './money'

/**
 * How a founder next door reads the times, and how far up a rich one goes. `engine/rivalStance.ts`
 * and `rivalStage.ts` read them.
 */

export type RivalStanceId = 'careful' | 'usual' | 'bold'

export interface RivalStance {
  name: string
  /** Part of the money that each trader there may invest. */
  budgetShare: number
  /** Factor on what one purchase for the office may cost. */
  spending: number
  /** Factor on the days of running costs that the firm wants to have before it hires. */
  runway: number
  /** Whether they move to a larger office now. */
  moves: boolean
}

export const RIVAL_STANCES: Readonly<Record<RivalStanceId, RivalStance>> = {
  careful: { name: 'Careful', budgetShare: 0.6, spending: 0.5, runway: 2, moves: false },
  usual: { name: 'As usual', budgetShare: 1, spending: 1, runway: 1, moves: true },
  bold: { name: 'Bold', budgetShare: 1, spending: 1.3, runway: 0.8, moves: true },
}

/** How much each part of the credit cycle speaks for care. Below 0 speaks for boldness. */
export const RIVAL_PRESSURE = { easing: -1, neutral: 0, tight: 1, credit_stress: 1.6 } as const

/** How much a stock that they hold and that is as crowded as can be adds to it. */
export const RIVAL_CROWD_PRESSURE = 1

/** A firm worth this much is willing to go up to this office. Lowest first. */
export const RIVAL_TIERS = [
  { name: 'Small firm', fromWorth: 0, office: 'boutique-city-office' },
  { name: 'House of name', fromWorth: goalPrice('large', 'long', 2) * 2, office: 'institutional-trading-floor' },
] as const
