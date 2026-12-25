import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { hashText } from '../src/engine/rng'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'
import { SCENARIOS } from './scenarios'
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

/** What a save lacks is created with the time as its seed, and that would be another game every time. */
const SEED = 7
function load(raw: unknown): GameState {
  const { now } = Date
  Date.now = () => SEED
  try {
    const state = migrateSave(structuredClone(raw))
    if (!state) throw new Error('This save cannot be read.')
    return { ...state, afk: { ...state.afk, run: null } }
  } finally {
    Date.now = now
  }
}

/** Real games from before, and one of each way to play from the start. */
const GAMES: readonly Game[] = [
  ...Object.entries(SAVES).map(([path, save]) => ({
    id: path.replace(/^.*\/|\.json$/g, ''),
    create: () => load(save.default),
    days: 120,
  })),
  { id: 'new-game', create: () => createInitialState(SEED), days: 60 },
  ...SCENARIOS.filter(({ id }) => id === 'strategies-rich').flatMap(({ variants }) =>
    variants.map(({ id, create, player }) => ({ id: `rich-${id}`, create: () => create(SEED), days: 120, player })),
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
  const text = JSON.stringify(state)
  const print = hashText(text).toString(16).padStart(8, '0')
  const speed = ((performance.now() - started) / game.days).toFixed(0)
  return { line: `${print}  ${id.padEnd(28)} ${speed.padStart(4)} ms per day, ${Math.round(text.length / 1000)} kB` }
}
