import { beats, staysWithin } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'
import { createHeld, createTrades, middle, seconds } from './pace'

const createTrader = (archetypeId: string, label: string, skill: number, isCalm = false): Variant => ({
  id: `${archetypeId}-${skill}${isCalm ? '-calm' : ''}`,
  label: `${label}, skill ${skill}${isCalm ? ', without news' : ''}`,
  ...(isCalm && { off: ['feature:events'] }),
  create: (seed) =>
    withStaff(createGame(seed, 40_000), { ...createTestPerson('trader', skill), archetypeId, level: 5 }),
})
const [usual, day] = [
  [createTrader('junior-trader', 'Junior trader', 20), createTrader('junior-trader', 'Junior trader', 70)],
  [createTrader('day-trader', 'Day trader', 20), createTrader('day-trader', 'Day trader', 70)],
] as const
const usualCalm = createTrader('junior-trader', 'Junior trader', 70, true)
const dayCalm = createTrader('day-trader', 'Day trader', 70, true)
const trades = createTrades('trades', 'Trades per minute')

export const traderTypes: Scenario = {
  id: 'trader-types',
  question: 'Is a day trader another way to trade, and neither the best nor useless?',
  setup: 'One trader without a wage and $40,000, on the whole market.',
  years: 4,
  games: 12,
  variants: [usual[0], day[0], usual[1], day[1], usualCalm, dayCalm],
  measures: [returnPerYear, worstFall, trades, createHeld('held', 'Usually held for', seconds, middle)],
  checks: [
    staysWithin(day[1], trades, 5, 20, 'A day trader is clearly fast'),
    beats(day[1], usual[1], returnPerYear, -0.03, 'A good day trader keeps up when things happen'),
    beats(usual[1], day[1], returnPerYear, -0.03, 'And does not run away from the others'),
    beats(usual[0], day[0], returnPerYear, 0, 'A weak day trader loses by trading too much'),
    beats(usualCalm, dayCalm, returnPerYear, 0, 'Without news, being fast only costs money'),
  ],
}
