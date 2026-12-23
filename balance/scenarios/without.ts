import { STARTING_CASH } from '../../src/data/config'
import { FEATURES } from '../../src/data/features'
import { foundCompany } from '../../src/engine/actions'
import { daysInDebt, factoryProfit, teamSize, worstFall, worth } from '../measures'
import { createGame } from '../setups'
import type { GameState } from '../../src/types/game'
import type { Scenario, Variant } from '../types'
import { runEverything } from './strategies'

/** Without a company, if companies are what is switched off. */
function create(seed: number): GameState {
  const game = createGame(seed, STARTING_CASH)
  const founded = foundCompany(game, 'car-parts', 'Brightline')
  return founded.ok ? founded.state : game
}

const createVariant = (id: string, label: string, off?: readonly string[]): Variant => ({
  id,
  label,
  create,
  player: runEverything,
  off,
})

const everything = createVariant('everything', 'Everything on')

/** A new feature shows up here by itself. */
export const without: Scenario = {
  id: 'without',
  question: 'What does each feature bring, and does the game work without it?',
  setup: 'The same player who uses everything, each time with one feature switched off.',
  years: 5,
  games: 4,
  variants: [
    everything,
    ...Object.entries(FEATURES).map(([id, { name }]) =>
      createVariant(id, `Without: ${name}`, [`feature:${id}`]),
    ),
  ],
  measures: [worth, worstFall, daysInDebt, teamSize, factoryProfit],
  checks: [],
}
