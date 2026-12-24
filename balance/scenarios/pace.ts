import { STARTING_CASH, TICKS_PER_DAY, TICKS_PER_SECOND } from '../../src/data/config'
import { INTERNS } from '../../src/data/traders'
import { hireStaff } from '../../src/engine/actions'
import { getMarket } from '../../src/engine/listings'
import type { DeskPosition, GameState } from '../../src/types/game'
import { percent } from '../format'
import { returnPerYear } from '../measures'
import { createGame, createTestPerson, unwrap, withStaff } from '../setups'
import type { Measure, Scenario, Variant } from '../types'

/** In real time, because that is what the player feels. */
const MINUTE = 60 * TICKS_PER_SECOND
const minutesSince = (start: GameState, state: GameState) => (state.tick - start.tick) / MINUTE
const number = (value: number) => value.toFixed(value < 10 ? 1 : 0)
export const seconds = (value: number) => (value < 120 ? `${Math.round(value)} s` : `${number(value / 60)} min`)

export const createTrades = (id: string, label: string, minutes = Infinity): Measure => ({
  id,
  label,
  format: number,
  start: (start) => {
    let trades = 0
    return {
      watch: (state) => {
        if (minutesSince(start, state) > minutes) return
        trades += state.desk.trades.filter(({ tick }) => tick > state.tick - TICKS_PER_DAY).length
      },
      read: (state) => trades / Math.min(minutes, minutesSince(start, state)),
    }
  },
})

/** Follows how long trades were open. */
export const createHeld = (id: string, label: string, format: Measure['format'], read: (held: number[]) => number): Measure => ({
  id,
  label,
  format,
  start: () => {
    let open: readonly DeskPosition[] = []
    const held: number[] = []
    return {
      watch: (state) => {
        const now = new Set(state.desk.positions)
        for (const position of open) {
          if (!now.has(position)) held.push((state.tick - position.openedTick) / TICKS_PER_SECOND)
        }
        open = state.desk.positions
      },
      read: () => (held.length > 0 ? read(held.sort((a, b) => a - b)) : null),
    }
  },
})

const newsPerMinute: Measure = {
  id: 'newsPerMinute',
  label: 'News per minute',
  format: number,
  start: (start) => ({ read: (state) => (state.events.nextId - start.events.nextId) / minutesSince(start, state) }),
}

const WINDOW_DAYS = 30

/** The fall of the stock that fell most within half a minute, over the whole game. */
const createFall = (id: string, label: string, read: (falls: number[]) => number): Measure => ({
  id,
  label,
  format: percent,
  start: () => {
    const past: Record<string, number>[] = []
    /** The worst fall of each stock. */
    const worst: Record<string, number> = {}
    return {
      watch: (state) => {
        const prices = Object.fromEntries(getMarket(state).stocks.map(({ id }) => [id, state.assets[id]?.price ?? 0]))
        past.push(prices)
        if (past.length > WINDOW_DAYS) past.shift()
        const before = past[0] ?? prices
        for (const [stock, price] of Object.entries(prices)) {
          const old = before[stock]
          if (old) worst[stock] = Math.max(worst[stock] ?? 0, 1 - price / old)
        }
      },
      read: () => read(Object.values(worst).sort((a, b) => a - b)),
    }
  },
})

export const middle = (sorted: number[]) => sorted[Math.floor(sorted.length / 2)] ?? 0

const createTrader = (skill: number): Variant => ({
  id: `trader-${skill}`,
  label: `Trader with skill ${skill}`,
  create: (seed) => withStaff(createGame(seed, STARTING_CASH), createTestPerson('trader', skill)),
})
const intern: Variant = {
  id: 'intern',
  label: 'A new game with one intern',
  create: (seed) => unwrap(hireStaff(createGame(seed, STARTING_CASH), INTERNS[0]?.id ?? '')),
}

export const pace: Scenario = {
  id: 'pace',
  question: 'How fast does it feel in real time?',
  setup: 'One trader alone. Everything is counted in real time at normal speed.',
  years: 8,
  games: 8,
  variants: [intern, createTrader(40), createTrader(99)],
  measures: [
    createTrades('firstTrades', 'Trades in the first minute', 1),
    createTrades('trades', 'Trades per minute'),
    createHeld('held', 'Usually held for', seconds, middle),
    createHeld('rushed', 'Closed within 10 s', percent, (held) => held.filter((s) => s <= 10).length / held.length),
    newsPerMinute,
    createFall('usualFall', 'Worst half minute of a usual stock', middle),
    createFall('worstFall', 'Worst half minute of any stock', (falls) => falls.at(-1) ?? 0),
    returnPerYear,
  ],
  checks: [],
}
