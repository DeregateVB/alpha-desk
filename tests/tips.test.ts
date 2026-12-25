import { expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { startEvent } from '../src/engine/events'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { getActiveNews, getEarlyNews } from '../src/engine/news'
import { migrateSave } from '../src/engine/save'
import { getOutlooks, getRumour, SIGNALS } from '../src/engine/signals'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { followNews, getImaginedMove, getTippedMove } from '../src/engine/tips'
import type { GameState, NewsTip, StaffMember } from '../src/types/game'

function createAnalyst(skill: number): StaffMember {
  const candidate = STAFF_CANDIDATES.find((c) => c.role === 'analyst')
  if (!candidate) throw new Error('No analyst')
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, skill]))
  return createStaffMember({ ...candidate, id: 'ana', name: 'Ana', skills })
}

const TARGET = { reach: 'company', assetId: 'nova' } as const
const nova = (state: GameState) => {
  const def = getMarket(state).stocks.find(({ id }) => id === 'nova')
  if (!def) throw new Error('nova')
  return def
}

/** A takeover bid that comes in a minute, and someone who might hear of it. */
function createGame(seed: number, ...staff: StaffMember[]): GameState {
  const startTick = 60 * TICKS_PER_DAY
  const event = { id: 1, eventId: 'takeover-bid', target: TARGET, strength: 1.4, startTick }
  return {
    ...createInitialState(seed),
    staff,
    events: { upcoming: [event], active: [], nextId: 2 },
  }
}

const withoutEvents = (state: GameState): GameState => ({
  ...state,
  events: { upcoming: [], active: [], nextId: 1 },
})

function followDays(state: GameState, days: number): GameState {
  const mods = getModifiers(state)
  for (let day = 1; day <= days; day++) {
    state = followNews({ ...state, tick: state.tick + TICKS_PER_DAY }, 0, mods)
  }
  return state
}

const createTip = (tip: Partial<NewsTip>): NewsTip => ({
  analystId: 'ana',
  storyId: null,
  eventId: 'takeover-bid',
  target: TARGET,
  strength: 1,
  heardTick: 0,
  dueTick: 3 * TICKS_PER_DAY,
  isPublic: false,
  ...tip,
})
const withTip = (state: GameState, tip: NewsTip): GameState => ({
  ...state,
  tips: { ...state.tips, tips: [tip] },
})

test('more skill hears more news early', { tags: 'slow' }, () => {
  const [low = 0, middle = 0, high = 0] = [5, 50, 99].map((skill) => {
    let heard = 0
    for (let seed = 1; seed <= 200; seed++) {
      const { tips } = followDays(createGame(seed, createAnalyst(skill)), 50).tips
      if (tips.some((tip) => tip.storyId === 1)) heard++
    }
    return heard
  })
  expect(low).toBeLessThan(10)
  expect(middle).toBeGreaterThan(low + 5)
  expect(high).toBeGreaterThan(middle + 25)
})

test('only weak analysts fall for rumours, and it shows in their record', () => {
  const countRumours = (skill: number) => {
    let wrong = 0
    for (let seed = 1; seed <= 10; seed++) {
      const state = followDays(withoutEvents(createGame(seed, createAnalyst(skill))), 504)
      wrong += state.tips.records.ana?.wrong ?? 0
    }
    return wrong
  }
  expect(countRumours(10)).toBeGreaterThan(40)
  expect(countRumours(90)).toBeLessThan(5)
})

test('an analyst only follows their own field', () => {
  const analyst: StaffMember = {
    ...createAnalyst(99),
    assignment: { scope: 'sector', sector: 'Energy' },
  }
  let state = startEvent(createGame(1, analyst), 'boss-affair', TARGET)
  state = startEvent(state, 'oil-shock', { reach: 'sector', sector: 'Energy' })
  const { tips } = followDays(state, 1).tips
  expect(tips.map((tip) => tip.eventId)).toEqual(['oil-shock'])
})

test('a true tip counts for traders of the same account, and a rumour is only a trap', () => {
  const game = createGame(1, createAnalyst(50))
  const read = (state: GameState, accountId = 'firm') => ({
    real: getTippedMove(state, accountId)(nova(state)),
    imagined: getImaginedMove(state, accountId)(nova(state)),
  })
  expect(read(game)).toEqual({ real: 0, imagined: 0 })

  const told = withTip(game, createTip({ storyId: 1, strength: 1 }))
  expect(read(told).real).toBeCloseTo(0.2 * 1.4)
  expect(read(told).imagined).toBeCloseTo(-0.2 * 0.4)
  expect(read(told, 'fund')).toEqual({ real: 0, imagined: 0 })

  const fooled = withTip(game, createTip({}))
  expect(read(fooled)).toEqual({ real: 0, imagined: 0.2 })
  expect(getRumour(fooled, 'firm')(nova(fooled))).toBeCloseTo(0.2)
  const expected = (state: GameState) =>
    getOutlooks(state, getModifiers(state), SIGNALS, 'firm')(nova(state)).expected
  expect(expected(fooled)).toBeCloseTo(expected(game))
  expect(expected(told)).toBeCloseTo(expected(game) + 0.28)
})

test('the player cannot tell a rumour from a real story', () => {
  const game = createGame(1, createAnalyst(50))
  const real = getEarlyNews(withTip(game, createTip({ storyId: 1 })))
  expect(real).toHaveLength(1)
  expect(getEarlyNews(withTip(game, createTip({})))).toEqual(real)
})

test('tips come true, fall apart, or go with the person', () => {
  const quiet = withoutEvents(createGame(1, createAnalyst(99)))
  const known = followDays(
    startEvent(withTip(quiet, createTip({ storyId: 1 })), 'takeover-bid', TARGET),
    1,
  )
  expect(known.tips.records.ana).toEqual({ right: 1, wrong: 0 })
  expect(getEarlyNews(known)).toEqual([])
  expect(getActiveNews(known)[0]?.opinions).toHaveLength(1)

  const fooled = followDays(withTip(quiet, createTip({})), 3)
  expect(fooled.tips.records.ana?.wrong).toBe(1)
  const { journal } = fooled
  expect(journal.some((e) => e.kind === 'falseRumour' && e.targetId === 'nova')).toBe(true)
  expect(followDays({ ...known, staff: [] }, 1).tips).toMatchObject({ tips: [], records: {} })
})

test('tips and coming events survive a reload, and old saves start without', () => {
  const state = followDays(createGame(3, createAnalyst(60)), 5)
  const told = withTip(state, createTip({ storyId: 1 }))
  expect(migrateSave(JSON.parse(JSON.stringify(told)))).toEqual(told)
  const { tips: _none, ...old } = { ...told, events: { active: [], nextId: 1 } }
  const loaded = migrateSave(JSON.parse(JSON.stringify(old)))
  expect(loaded?.tips.tips).toEqual([])
  expect(loaded?.events.upcoming).toEqual([])
})
