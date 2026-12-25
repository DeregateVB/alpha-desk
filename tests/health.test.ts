import { describe, expect, it, test } from 'vitest'
import { checkHealth, formatHealth, HEALTH_CHECKS } from '../balance/health'
import { findBrokenNumbers } from '../balance/brokenNumbers'
import { getOpenVariants } from '../balance/report'
import { SCENARIOS } from '../balance/scenarios'
import { planJobs, runJob } from '../balance/simulate'
import { createAt, loadStation, STATION_HOURS, STATION_IDS } from '../balance/stations'
import { TEST_PLAYERS } from '../balance/testPlayers'
import { getTogetherId, readTogether } from '../balance/together'
import type { JobResult, Scenario } from '../balance/types'
import { beats } from '../balance/checks'
import { returnPerYear } from '../balance/measures'
import { getMarket } from '../src/engine/listings'
import type { GameState } from '../src/types/game'

/** Checks that the tools find what they look for. Whether the game is healthy is what `--health` says. */

const [firstId = ''] = STATION_IDS
const healthy = loadStation(firstId)

const read = (id: string, start: GameState, days: readonly GameState[]) => {
  const watcher = HEALTH_CHECKS.find((check) => check.id === id)?.start(start)
  for (const state of days) watcher?.watch?.(state)
  return watcher?.read(days.at(-1) ?? start, 10)
}

describe('the stations', () => {
  it('load, and the firms are bigger the later it is', () => {
    const sizes = STATION_HOURS.map((hours) => createAt(hours)(1).staff.length)
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b))
    for (const id of STATION_IDS) expect(findBrokenNumbers(loadStation(id))).toEqual([])
  })

  it('give every seed other luck and take turns', () => {
    const [a, b, c] = [1, 2, 3].map(createAt(STATION_HOURS[0]))
    expect(a?.seed).not.toBe(b?.seed)
    expect(a?.seed).toBe(c?.seed)
    expect(a?.rngState).not.toBe(c?.rngState)
  })

  it('can be the start of a test of many switches', () => {
    const scenario = readTogether(getTogetherId(['feature:clients', 'feature:courses'], 50))
    expect(scenario?.setup).toContain('50 hours')
    expect(scenario?.variants[0]?.create(1).staff).toEqual(createAt(50)(1).staff)
  })
})

describe('the health check', () => {
  it('plays a station and has nothing to say about broken numbers', () => {
    const job = { stationId: firstId, playerId: TEST_PLAYERS[0]?.id ?? '', minutes: 0.1 }
    const result = checkHealth(job, HEALTH_CHECKS.filter(({ id }) => id === 'numbers' || id === 'save'))
    expect(result.findings).toEqual([])
    expect(formatHealth([result])).toContain('nothing strange')
  })

  it('finds an industry that dies out', () => {
    const sector = getMarket(healthy).stocks[0]?.sector
    const gone = getMarket(healthy).stocks.filter((stock) => stock.sector === sector).map(({ id }) => [id, { sector: sector ?? '', tick: 0 }])
    const removed = { ...healthy.listings.removed, ...Object.fromEntries(gone) } as GameState['listings']['removed']
    const state = { ...healthy, listings: { ...healthy.listings, removed, added: [] } }
    expect(read('industries', healthy, [healthy])).toBeNull()
    expect(read('industries', healthy, [state])).toContain(sector)
  })

  it('finds traders who all buy the same', () => {
    const [stock] = getMarket(healthy).stocks
    const [position] = healthy.desk.positions
    if (!stock || !position) throw new Error('This station has no trades')
    const positions = ['a', 'b', 'c', 'd'].map((traderId) => ({ ...position, traderId, assetId: stock.id }))
    expect(read('crowding', healthy, [{ ...healthy, desk: { ...healthy.desk, positions } }])).toContain('one stock')
  })

  it('finds a long time without anything new, and broken numbers', () => {
    const later = { ...healthy, tick: healthy.tick + 1_000_000, journal: [] }
    expect(read('quiet', healthy, [later])).toContain('nothing new')
    expect(read('numbers', healthy, [{ ...healthy, tick: NaN }])).toContain('.tick')
  })
})

test('a test stops when its answer is certain, and goes on while it is not', () => {
  const create = () => healthy
  const [good, bad] = ['good', 'bad'].map((id) => ({ id, label: id, create }))
  if (!good || !bad) return
  const scenario: Scenario = {
    id: 'x', question: '', setup: '', years: 1, games: 8, variants: [good, bad], measures: [returnPerYear],
    checks: [beats(good, bad, returnPerYear, 0, '')],
  }
  const results = (gaps: number[]): JobResult[] =>
    gaps.flatMap((gap, seed) => [['good', gap], ['bad', 0]].map(([variantId, value]) => (
      { job: { scenarioId: 'x', variantId: `${variantId}`, seed, years: 1 }, values: { returnPerYear: Number(value) } })))
  expect(getOpenVariants(scenario, results([0.5, 0.52, 0.49, 0.5]))).toEqual([])
  // Clear enough for a verdict, but not for a stop after so few games.
  expect(getOpenVariants(scenario, results([0.5, 0.2, 0.1, 0.5]))).toEqual(['good', 'bad'])
  expect(getOpenVariants({ ...scenario, checks: [] }, results([0.5, 0.52, 0.49, 0.5]))).toEqual(['good', 'bad'])
})

test('the scenario of the first 200 hours starts at every station', () => {
  const scenario = SCENARIOS.find(({ id }) => id === 'first-200-hours')
  if (!scenario) throw new Error('It is gone')
  expect(scenario.variants).toHaveLength(STATION_HOURS.length * TEST_PLAYERS.length)
  const [job] = planJobs(scenario, 1, 0.02)
  expect(job && runJob(job).values.quietMinutes).toBeGreaterThanOrEqual(0)
})
