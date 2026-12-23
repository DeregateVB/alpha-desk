import { beats, staysWithin } from '../checks'
import {
  biggestMove,
  eventsPerYear,
  priceLevel,
  returnPerYear,
  stockSwings,
  worstFall,
} from '../measures'
import { createGame, createTestPerson, withoutEvents, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const CASH = 15_000
const SKILLS = [10, 80]
/** Good and bad news should cancel out, so prices may not drift further than this. */
const MAX_DRIFT = 0.1
const MAX_DAILY_MOVE = 0.35

const createPair = (id: string, label: string, create: Variant['create']) => ({
  lively: { id: `${id}-events`, label: `${label}, events`, create },
  quiet: { id: `${id}-quiet`, label: `${label}, no events`, create, world: withoutEvents },
})

const market = createPair('market', 'No trader', (seed) => createGame(seed, CASH))
const traders = SKILLS.map((skill) =>
  createPair(`trader-${skill}`, `Trader ${skill}`, (seed) =>
    withStaff(createGame(seed, CASH), createTestPerson('trader', skill)),
  ),
)
const bestTraders = traders.at(-1)

export const events: Scenario = {
  id: 'events',
  question: 'What do events do to the market and to traders?',
  setup: 'The same games with events, and with every event taken back as soon as it starts. Traders have no wage and $15,000 in cash.',
  years: 4,
  games: 40,
  variants: [market, ...traders].flatMap(({ lively, quiet }) => [lively, quiet]),
  measures: [eventsPerYear, priceLevel, stockSwings, biggestMove, returnPerYear, worstFall],
  checks: [
    staysWithin(market.lively, priceLevel, -MAX_DRIFT, MAX_DRIFT, 'Prices do not drift away'),
    staysWithin(market.lively, biggestMove, -Infinity, MAX_DAILY_MOVE, 'No stock jumps absurdly in a day'),
    beats(market.lively, market.quiet, stockSwings, 0.02, 'Events make the market livelier'),
    ...(bestTraders
      ? [beats(bestTraders.lively, bestTraders.quiet, returnPerYear, 0, 'A good trader profits from news')]
      : []),
  ],
}
