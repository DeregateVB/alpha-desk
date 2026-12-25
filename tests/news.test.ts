import { expect, test, vi } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { EVENT_REACH_MOVE } from '../src/data/config'
import { buyAsset } from '../src/engine/actions'
import { getPendingEventMove, startEvent } from '../src/engine/events'
import { getForces } from '../src/engine/forces'
import { getActiveNews, getPastNews } from '../src/engine/news'
import { createInitialState } from '../src/engine/state'
import type { GameEventDefinition, GameState } from '../src/types/game'
import { runDays } from './helpers'

vi.mock('../src/data/events', () => {
  const EVENTS: GameEventDefinition[] = [
    {
      id: 'oil',
      name: 'Oil',
      description: '',
      reach: 'sector',
      timesPerYear: 0,
      durationDays: 10,
      effects: [
        { priceMove: 0.2, marginMult: 1.5 },
        { on: { reach: 'market' }, priceMove: -0.05, volatilityMult: 2 },
      ],
    },
    {
      id: 'only-health',
      name: 'Health',
      description: '',
      reach: 'company',
      sectors: ['Healthcare'],
      timesPerYear: 100,
      durationDays: 1,
      effects: [{ priceMove: 0.01 }],
    },
    {
      id: 'affair',
      name: 'Affair',
      description: '',
      reach: 'company',
      timesPerYear: 0,
      durationDays: 2,
      effects: [{ priceMove: -0.1 }],
      followUps: [
        { eventId: 'cleared', chance: 0.5 },
        { eventId: 'deleted-event', chance: 0.25 },
      ],
    },
    {
      id: 'cleared',
      name: 'Cleared',
      description: '',
      reach: 'company',
      timesPerYear: 0,
      durationDays: 2,
      effects: [{ priceMove: 0.1 }],
    },
  ]
  return { EVENTS }
})

const find = (sector: string) => {
  const def = STOCKS.find((s) => s.sector === sector)
  if (!def) throw new Error(sector)
  return def
}
const ENERGY = find('Energy')
const TECH = find('Technology')
const startOil = (state: GameState, strength = 1) =>
  startEvent(state, 'oil', { reach: 'sector', sector: 'Energy' }, strength)

const MARKET_MOVE = -0.05 * EVENT_REACH_MOVE.market
const OIL_MOVE = 0.2 * EVENT_REACH_MOVE.sector + MARKET_MOVE

test('the pushes of an event add up to its price move, most of it in the first half', () => {
  const start = createInitialState(1)
  const calm = getForces(start)(ENERGY).driftAnnual
  let state = startOil(start)
  expect(getPendingEventMove(state)(ENERGY)).toBeCloseTo(OIL_MOVE)
  expect(getPendingEventMove(state)(TECH)).toBeCloseTo(MARKET_MOVE)

  let sum = 0
  for (let tick = 0; tick < 200; tick++) {
    sum += (getForces({ ...state, tick })(ENERGY).driftAnnual - calm) / 5040
    if (tick === 99) expect(sum).toBeGreaterThan(OIL_MOVE * 0.6)
  }
  expect(sum).toBeCloseTo(OIL_MOVE)
  state = { ...state, tick: 200 }
  expect(getPendingEventMove(state)(ENERGY)).toBe(0)
})

test('news shows who is hit, which way and what the player holds', () => {
  const bought = buyAsset(createInitialState(1), TECH.id, 2)
  if (!bought.ok) throw new Error(bought.error)
  const [news] = getActiveNews(startOil(bought.state))
  expect(news).toMatchObject({ title: 'Oil', targetName: 'Energy', tone: 'up', daysLeft: 10 })
  expect(news?.impacts).toEqual([
    { targetName: 'Energy', tone: 'up', swingsMore: false, changesBusiness: true },
    { targetName: 'Whole market', tone: 'down', swingsMore: true, changesBusiness: false },
  ])
  expect(news?.held.map((h) => h.ticker)).toEqual([TECH.ticker])
})

test('a story moves from the running to the earlier news when it is over', () => {
  const isOil = (news: { title: string }) => news.title === 'Oil'
  const running = runDays(startOil(createInitialState(1)), 5)
  expect(getActiveNews(running).some(isOil)).toBe(true)
  expect(getPastNews(running).some(isOil)).toBe(false)
  const over = runDays(running, 6)
  expect(getActiveNews(over).some(isOil)).toBe(false)
  expect(getPastNews(over).find(isOil)).toMatchObject({ targetName: 'Energy', daysAgo: 11 })
})

test('news about an event that was removed from the game still reads well', () => {
  const start = createInitialState(1)
  const entry = { tick: 0, kind: 'eventStarted', subjectId: 'gone', label: 'Old story', targetId: 'Energy' } as const
  expect(getPastNews({ ...start, journal: [entry] })).toMatchObject([
    { title: 'Old story', targetName: 'Energy', tone: 'mixed' },
  ])
})

test('an event limited to a sector is only drawn there', () => {
  const { journal } = runDays(createInitialState(2), 100)
  const drawn = journal.filter((e) => e.subjectId === 'only-health' && e.kind === 'eventStarted')
  expect(drawn.length).toBeGreaterThan(10)
  for (const { targetId } of drawn) {
    expect(STOCKS.find((s) => s.id === targetId)?.sector).toBe('Healthcare')
  }
})

test('endless news cannot push a business out of its range', () => {
  let state = createInitialState(1)
  for (let i = 0; i < 100; i++) {
    state = startOil({ ...state, events: { ...state.events, active: [] } }, 1.5)
  }
  const margin = state.companies[ENERGY.id]?.netMargin ?? 0
  expect(margin / ENERGY.company.netMargin).toBeGreaterThan(1.8)
  expect(margin / ENERGY.company.netMargin).toBeLessThanOrEqual(2)
})

test('a story goes on about as often as its chance says, for the same company', { tags: 'slow' }, () => {
  const target = { reach: 'company', assetId: TECH.id } as const
  let continued = 0
  for (let seed = 1; seed <= 200; seed++) {
    const state = runDays(startEvent(createInitialState(seed), 'affair', target, 1.2), 3)
    const next = state.events.active.find((event) => event.eventId === 'cleared')
    if (!next) continue
    continued++
    expect(next).toMatchObject({ target, strength: 1.2 })
  }
  expect(continued).toBeGreaterThan(75)
  expect(continued).toBeLessThan(125)
})
