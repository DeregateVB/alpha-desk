import { ETFS } from '../../src/data/assets'
import { MAX_STAFF_LEVEL, TICKS_PER_YEAR } from '../../src/data/config'
import { getNetYield } from '../../src/engine/dividends'
import { getMarket } from '../../src/engine/listings'
import { getModifiers } from '../../src/engine/modifiers'
import type { GameState } from '../../src/types/game'
import { isHigher } from '../checks'
import { percent } from '../format'
import { returnPerYear } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

const CASH = 15_000

const createVariant = (skill: number): Variant => ({
  id: `trader-${skill}`,
  label: `Trader with skill ${skill}`,
  // At the top level, so that they can handle all of the money.
  create: (seed) =>
    withStaff(createGame(seed, CASH), { ...createTestPerson('trader', skill), level: MAX_STAFF_LEVEL }),
})
const best = createVariant(99)
const good = createVariant(70)
const average = createVariant(40)

/** What the money would have made in one fund, dividends included, in the same game. */
function createFundReturn(id: string, ticker: string): Measure {
  const read = (start: GameState, state: GameState): number => {
    const def = getMarket(state).byId.get(id)
    const growth = (state.assets[id]?.price ?? 0) / (start.assets[id]?.price ?? 1)
    const years = (state.tick - start.tick) / TICKS_PER_YEAR
    const income = def ? getNetYield(def, getModifiers(state)) * years : 0
    // The same way of counting as `returnPerYear`.
    return (growth * (1 + income) - 1) / years
  }
  return { id, label: ticker, format: percent, start: (start) => ({ read: (state) => read(start, state) }) }
}

const fundReturns = ETFS.filter(({ inverse }) => !inverse).map(({ id, ticker }) => createFundReturn(id, ticker))

const highestReturn: Measure = {
  id: 'highestReturn',
  label: 'Luckiest fund',
  format: percent,
  start: (start) => {
    const gauges = fundReturns.map((fund) => fund.start(start))
    return { read: (state) => Math.max(...gauges.map(({ read }) => read(state) ?? 0)) }
  },
}

export const funds: Scenario = {
  id: 'funds',
  question: 'Can good traders still beat every fund?',
  setup: 'One trader who works for free, with $15,000. The funds are measured in the same games, so nobody has to buy them.',
  years: 4,
  games: 16,
  variants: [best, good, average],
  measures: [returnPerYear, ...fundReturns, highestReturn],
  checks: fundReturns.flatMap((fund) => [
    isHigher(best, returnPerYear, fund, `The best trader beats ${fund.label}`),
    isHigher(good, returnPerYear, fund, `A good trader beats ${fund.label}`),
  ]),
}
