import { FIRM_ID } from '../../src/engine/accounts'
import { getMarket } from '../../src/engine/listings'
import { getOptionsWorth } from '../../src/engine/options'
import { getAccountWorth } from '../../src/engine/worth'
import type { GameState } from '../../src/types/game'
import { beats, staysWithin } from '../checks'
import { percent } from '../format'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'
import { createHeld, createTrades, middle, seconds } from './pace'

const createTrader = (archetypeId: string, label: string, skill: number, isCalm = false): Variant => ({
  id: `${archetypeId}-${skill}${isCalm ? '-calm' : ''}`,
  label: `${label}, skill ${skill}${isCalm ? ', without news' : ''}`,
  ...(isCalm && { off: ['feature:events'] }),
  create: (seed) =>
    withStaff(createGame(seed, 40_000), { ...createTestPerson('trader', skill), archetypeId, level: 5 }),
})
const createPair = (archetypeId: string, label: string) => [createTrader(archetypeId, label, 20), createTrader(archetypeId, label, 70)] as const
const usual = createPair('junior-trader', 'Junior trader')
const day = createPair('day-trader', 'Day trader')
const macro = createPair('macro-trader', 'Macro trader')
const quant = createPair('quant-trader', 'Quant trader')
const dividend = createPair('dividend-trader', 'Dividend trader')
const options = createPair('options-trader', 'Options trader')
const sector = createPair('sector-specialist', 'Industry specialist')
const usualCalm = createTrader('junior-trader', 'Junior trader', 70, true)
const dayCalm = createTrader('day-trader', 'Day trader', 70, true)
const trades = createTrades('trades', 'Trades per minute')

/** The average of a number over all days on which it is known. */
const createUsual = (id: string, label: string, format: Measure['format'], get: (state: GameState) => number | null): Measure => ({
  id,
  label,
  format,
  start: () => {
    let [sum, days] = [0, 0]
    return {
      watch: (state) => {
        const value = get(state)
        if (value !== null) [sum, days] = [sum + value, days + 1]
      },
      read: () => (days > 0 ? sum / days : null),
    }
  },
})
const getOpen = (state: GameState) => {
  const { byId } = getMarket(state)
  return state.desk.positions.map(({ assetId, shares }) => ({ isFund: byId.get(assetId)?.kind !== 'stock', amount: shares * (state.assets[assetId]?.price ?? 0) }))
}
const add = (list: readonly { amount: number }[]) => list.reduce((sum, { amount }) => sum + amount, 0)
const open = createUsual('open', 'Trades open at once', (value) => value.toFixed(1), (state) => state.desk.positions.length)
const invested = createUsual('invested', 'Of the money in shares', percent, (state) => {
  const amount = add(getOpen(state))
  return amount / (amount + state.accounts.firm.cash)
})
const funds = createUsual('funds', 'Of it in funds', percent, (state) => {
  const all = getOpen(state)
  return all.length > 0 ? add(all.filter(({ isFund }) => isFund)) / add(all) : null
})

const income = createUsual('income', 'Yearly dividend of its shares', percent, (state) => {
  const { byId } = getMarket(state)
  const all = state.desk.positions.map(({ assetId, shares }) => ({ amount: shares * (state.assets[assetId]?.price ?? 0), pays: byId.get(assetId)?.dividendYieldAnnual ?? 0 }))
  return all.length > 0 ? all.reduce((sum, { amount, pays }) => sum + amount * pays, 0) / add(all) : null
})
const premiums = createUsual('premiums', 'Of the worth in calls and puts', percent, (state) => getOptionsWorth(state, FIRM_ID) / getAccountWorth(state, state.accounts.firm))

/** What came back for each dollar that was paid for calls and puts. Those still open do not count. */
const givenBack: Measure = {
  id: 'givenBack',
  label: 'Back for $1 of calls and puts',
  format: (value) => `$${value.toFixed(2)}`,
  start: () => {
    let last: GameState | undefined
    return {
      watch: (state) => {
        last = state
      },
      read: () => {
        const { contracts = [], seller } = last?.options ?? {}
        const paid = (seller?.premiums ?? 0) - contracts.reduce((sum, { premium }) => sum + premium, 0)
        return seller && paid > 0 ? seller.payouts / paid : null
      },
    }
  },
}

export const traderTypes: Scenario = {
  id: 'trader-types',
  question: 'Does each type of trader trade in a way of its own, and is none the best or useless?',
  setup: 'One trader without a wage and $40,000, on the whole market.',
  years: 4,
  games: 12,
  variants: [usual[0], day[0], macro[0], quant[0], dividend[0], options[0], sector[0], usual[1], day[1], macro[1], quant[1], dividend[1], options[1], sector[1], usualCalm, dayCalm],
  measures: [returnPerYear, worstFall, trades, createHeld('held', 'Usually held for', seconds, middle), open, invested, funds, income, premiums, givenBack],
  checks: [
    staysWithin(day[1], trades, 5, 20, 'A day trader is clearly fast'),
    beats(day[1], usual[1], returnPerYear, -0.03, 'A good day trader keeps up when things happen'),
    beats(usual[1], day[1], returnPerYear, -0.03, 'And does not run away from the others'),
    beats(usual[0], day[0], returnPerYear, 0, 'A weak day trader loses by trading too much'),
    beats(usualCalm, dayCalm, returnPerYear, 0, 'Without news, being fast only costs money'),
    beats(macro[1], usual[1], returnPerYear, -0.05, 'A good macro trader keeps up'),
    beats(usual[1], macro[1], returnPerYear, -0.05, 'And does not run away from the others'),
    beats(quant[1], usual[1], returnPerYear, -0.05, 'A good quant trader keeps up'),
    beats(usual[1], quant[1], returnPerYear, -0.05, 'And does not run away from the others'),
    beats(quant[1], macro[1], open, 2, 'A quant trader has more trades open than a macro trader'),
    beats(dividend[1], usual[1], income, 0.005, 'A dividend trader buys what pays'),
    beats(dividend[1], usual[1], returnPerYear, -0.06, 'And earns enough with it'),
    beats(options[1], usual[1], returnPerYear, -0.06, 'A good options trader keeps up'),
    beats(usual[1], options[1], returnPerYear, -0.08, 'And does not run away from the others'),
    staysWithin(options[0], givenBack, 0, 1, 'Without skill, calls and puts only cost money'),
    beats(options[1], options[0], givenBack, 0, 'And pay for whoever is good'),
    beats(usual[1], sector[1], returnPerYear, -0.02, 'A specialist on the whole market is no better than an all-rounder'),
    beats(macro[1], quant[1], funds, 0.1, 'A macro trader likes funds more'),
  ],
}
