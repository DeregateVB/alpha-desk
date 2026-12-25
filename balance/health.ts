import { DAYS_PER_YEAR, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { SWITCHED_OFF } from '../src/data/features'
import { ASSETS_BY_ID } from '../src/data/assets'
import { getMarket } from '../src/engine/listings'
import { isWorldNews } from '../src/engine/journal'
import { migrateSave } from '../src/engine/save'
import { canDo } from '../src/engine/staffTasks'
import { setSwitchedOff } from '../src/engine/switches'
import { runTick } from '../src/engine/tick'
import type { GameState } from '../src/types/game'
import { dollars } from './format'
import { getWorth } from './measures'
import { mean } from './statistics'
import { loadStation, STATION_IDS } from './stations'
import { TEST_PLAYERS, getTestPlayer } from './testPlayers'

/**
 * Looks for what nobody asked about. Plays the stations with every test player and says only
 * what is strange. A scenario answers a question, and this finds the questions.
 */

export interface HealthCheck {
  id: string
  /** Gets the game as it starts. `read` returns a sentence for what is wrong, or null. */
  start: (state: GameState) => {
    watch?: (state: GameState) => void
    read: (state: GameState, minutes: number) => string | null
  }
}

/** Paths of all numbers that are none. */
export function findBrokenNumbers(value: unknown, path = ''): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [path]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, entry]) => findBrokenNumbers(entry, `${path}.${key}`))
}

const MOST_IN_ONE_STOCK = 0.6
const FEWEST_STOCKS_LEFT = 0.6
const LONGEST_QUIET_MINUTES = 8
/** Of the money at the start, for ten minutes. */
const MOST_GROWTH = 2
const DEEPEST_FALL = 0.5
const DAYS_PER_MINUTE = 60

const countBySector = (state: GameState): Map<string, number> => {
  const counts = new Map<string, number>()
  for (const { sector } of getMarket(state).stocks) counts.set(sector, (counts.get(sector) ?? 0) + 1)
  return counts
}

const getPrices = (state: GameState): Map<string, number> =>
  new Map(getMarket(state).stocks.map(({ id }) => [id, state.assets[id]?.price ?? 0]))

const percent = (value: number): string => `${Math.round(value * 100)}%`

export const HEALTH_CHECKS: readonly HealthCheck[] = [
  {
    id: 'numbers',
    start: () => ({
      read: (state) => {
        const broken = findBrokenNumbers(state)
        const debts = Object.entries(state.accounts).filter(([, { cash }]) => cash < 0).map(([id]) => id)
        if (broken.length > 0) return `${broken.length} broken numbers, such as ${broken[0]}`
        return debts.length > 0 ? `less than no cash in ${debts.join(', ')}` : null
      },
    }),
  },
  {
    id: 'save',
    start: () => ({
      read: (state) => {
        const text = JSON.stringify(state)
        const loaded = migrateSave(JSON.parse(text)) as Record<string, unknown> | null
        if (!loaded) return 'the save does not load'
        const changed = Object.entries(JSON.parse(text) as Record<string, unknown>)
          .filter(([key, value]) => key !== 'afk' && key !== 'briefing' && !isSame(value, loaded[key]))
          .map(([key]) => key)
        return changed.length > 0 ? `saving and loading changes ${changed.join(', ')}` : null
      },
    }),
  },
  {
    id: 'industries',
    start: (start) => {
      const before = countBySector(start)
      return {
        read: (state) => {
          const now = countBySector(state)
          const dying = [...before].filter(([sector, count]) => (now.get(sector) ?? 0) < count * FEWEST_STOCKS_LEFT)
          return dying.length > 0
            ? `industries die out: ${dying.map(([sector, count]) => `${sector} from ${count} to ${now.get(sector) ?? 0} stocks`).join(', ')}`
            : null
        },
      }
    },
  },
  {
    id: 'prices',
    start: (start) => {
      const before = getPrices(start)
      return {
        read: (state) => {
          const now = getPrices(state)
          const changes = [...before].flatMap(([id, old]) => (now.has(id) && old > 0 ? [Math.log((now.get(id) ?? 0) / old)] : []))
          const average = Math.exp(mean(changes))
          return average > 1.6 || average < 0.6 ? `the usual stock is at ${percent(average)} of its price` : null
        },
      }
    },
  },
  {
    id: 'crowding',
    start: () => {
      let days = 0
      let crowded = 0
      const names = new Map<string, number>()
      return {
        watch: (state) => {
          const traders = new Set(state.desk.positions.map(({ traderId }) => traderId))
          if (traders.size < 4) return
          days++
          const money = new Map<string, number>()
          for (const { assetId, costBasis } of state.desk.positions) money.set(assetId, (money.get(assetId) ?? 0) + costBasis)
          const total = [...money.values()].reduce((sum, value) => sum + value, 0)
          const [id, most] = [...money].sort((a, b) => b[1] - a[1])[0] ?? ['', 0]
          if (most <= total * MOST_IN_ONE_STOCK) return
          crowded++
          names.set(id, (names.get(id) ?? 0) + 1)
        },
        read: () => {
          if (days === 0 || crowded < days / 4) return null
          const [id] = [...names].sort((a, b) => b[1] - a[1])[0] ?? ['']
          return `most of the money of all traders is in one stock for ${percent(crowded / days)} of the time, mostly ${ASSETS_BY_ID.get(id)?.name ?? id}`
        },
      }
    },
  },
  {
    id: 'idle',
    start: () => {
      let traders = 0
      let idle = 0
      return {
        watch: (state) => {
          const busy = new Set(state.desk.positions.map(({ traderId }) => traderId))
          const away = new Set(state.clients.jobs.map(({ staffId }) => staffId))
          const team = state.staff.filter((member) => canDo(member, 'trade') && !away.has(member.id))
          traders += team.length
          idle += team.filter(({ id }) => !busy.has(id)).length
        },
        read: () => (traders > 0 && idle > traders * 0.6 ? `traders own nothing for ${percent(idle / traders)} of the time` : null),
      }
    },
  },
  {
    id: 'quiet',
    start: (start) => {
      let last = start.tick
      let longest = 0
      return {
        watch: (state) => {
          const isNew = state.journal.some(({ tick, kind }) => tick > state.tick - TICKS_PER_DAY && !isWorldNews(kind))
          if (isNew) last = state.tick
          longest = Math.max(longest, state.tick - last)
        },
        read: () => {
          const minutes = longest / TICKS_PER_DAY / DAYS_PER_MINUTE
          return minutes >= LONGEST_QUIET_MINUTES ? `nothing new in the firm for ${minutes.toFixed(0)} minutes` : null
        },
      }
    },
  },
  {
    id: 'debt',
    start: () => {
      let days = 0
      let owing = 0
      return {
        watch: (state) => {
          days++
          if (state.accounts.firm.upkeep.unpaid > 0) owing++
        },
        read: () => (owing > days / 5 ? `the firm cannot pay its costs for ${percent(owing / days)} of the time` : null),
      }
    },
  },
  {
    id: 'money',
    start: (start) => {
      const before = getWorth(start)
      return {
        read: (state, minutes) => {
          const now = getWorth(state)
          const growth = (now / before - 1) * (10 / minutes)
          if (before <= 0) return null
          return growth > MOST_GROWTH || now < before * (1 - DEEPEST_FALL) ? `the firm goes from ${dollars(before)} to ${dollars(now)}` : null
        },
      }
    },
  },
]

/** The same values, whatever the order of the keys. A field that is undefined counts as missing. */
function isSame(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...keys].every((key) => isSame((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]))
}

export interface HealthJob {
  stationId: string
  playerId: string
  minutes: number
  off?: readonly string[]
}

export interface HealthResult {
  job: HealthJob
  findings: string[]
}

export const planHealth = (minutes: number, off?: readonly string[]): HealthJob[] =>
  STATION_IDS.flatMap((stationId) => TEST_PLAYERS.map(({ id }) => ({ stationId, playerId: id, minutes, off })))

export function checkHealth(job: HealthJob, checks = HEALTH_CHECKS): HealthResult {
  setSwitchedOff([...SWITCHED_OFF, ...(job.off ?? [])])
  const { play } = getTestPlayer(job.playerId)
  let state = loadStation(job.stationId)
  const watchers = checks.map(({ start }) => start(state))
  for (let day = 0; day < job.minutes * DAYS_PER_MINUTE; day++) {
    state = play(state)
    for (let i = 0; i < TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
    for (const { watch } of watchers) watch?.(state)
  }
  return { job, findings: watchers.flatMap(({ read }) => read(state, job.minutes) ?? []) }
}

/** One line for each kind of finding, because the same thing often shows in many games. */
export function formatHealth(results: readonly HealthResult[]): string {
  const [first] = results
  const lines = results
    .flatMap(({ job, findings }) => findings.map((text) => `- ${job.stationId}, ${getTestPlayer(job.playerId).name.toLowerCase()}: ${text}`))
    .sort()
  const played = `${results.length} games of ${first?.job.minutes ?? 0} minutes (${((first?.job.minutes ?? 0) * DAYS_PER_MINUTE / DAYS_PER_YEAR).toFixed(1)} market years)`
  return lines.length === 0 ? `${played}: nothing strange.` : [`${played}, and this is strange:`, ...lines].join('\n')
}
