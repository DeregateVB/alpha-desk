import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { hashText } from '../src/engine/rng'
import { createInitialState } from '../src/engine/state'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'
import { SCENARIOS } from './scenarios'
import { loadFixed, loadStation, STATION_IDS } from './stations'
import { getTestPlayer } from './testPlayers'
import type { Variant } from './types'

/**
 * Plays the same games every time and says in a few letters how each one ended. After a change
 * that must not change the game, such as moving code or making it faster, they have to be the
 * same as before. It takes seconds, and finds what tests with ranges miss.
 */

interface Game {
  id: string
  create: () => GameState
  days: number
  player?: Variant['player']
}

const SAVES = import.meta.glob<{ default: unknown }>('../tests/saves/*.json', { eager: true })

const SEED = 7

/** They end exactly like `team`, because a firm without a name has no clients, finds or fund yet. */
const SAME_AS_TEAM = ['fund', 'clients', 'gems']

/** Real games from before, firms along the way, and one of each way to play that differs so early. */
const GAMES: readonly Game[] = [
  ...Object.entries(SAVES).map(([path, save]) => ({
    id: path.replace(/^.*\/|\.json$/g, ''),
    create: () => loadFixed(structuredClone(save.default), SEED),
    days: 120,
  })),
  ...STATION_IDS.map((id) => ({ id, create: () => loadStation(id, SEED), days: 60, player: getTestPlayer('min-maxer').play })),
  { id: 'new-game', create: () => createInitialState(SEED), days: 60 },
  ...SCENARIOS.filter(({ id }) => id === 'strategies-rich').flatMap(({ variants }) =>
    variants.filter(({ id }) => !SAME_AS_TEAM.includes(id)).map(({ id, create, player }) => ({ id: `rich-${id}`, create: () => create(SEED), days: 120, player })),
  ),
]

export const FINGERPRINT_IDS = GAMES.map(({ id }) => id)

export function takeFingerprint(id: string): { line: string } {
  const game = GAMES.find((entry) => entry.id === id)
  if (!game) throw new Error(`Unknown game: ${id}`)
  let state = game.create()
  const started = performance.now()
  for (let day = 0; day < game.days; day++) {
    if (game.player) state = game.player(state)
    for (let i = 0; i < TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
  }
  // These only remember what happened, so they may change without the game playing differently.
  const { depot: _depot, ranking: _ranking, ...rest } = state
  const text = JSON.stringify(rest)
  const print = hashText(text).toString(16).padStart(8, '0')
  const speed = ((performance.now() - started) / game.days).toFixed(0)
  return { line: `${print}  ${id.padEnd(28)} ${speed.padStart(4)} ms per day, ${Math.round(text.length / 1000)} kB` }
}
