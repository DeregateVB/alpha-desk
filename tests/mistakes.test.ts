import { expect, test } from 'vitest'
import { MISTAKES } from '../src/data/mistakes'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { fireStaff } from '../src/engine/actions'
import { HYPE, RUMOUR } from '../src/engine/desk'
import { findMistake, getLearnedView, getTaughtSkill, getTrapLeft, reviewTrade } from '../src/engine/mistakes'
import { migrateSave } from '../src/engine/save'
import { SIGNALS } from '../src/engine/signals'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { getTradeStory } from '../src/engine/tradeStory'
import type { DeskPosition, GameState, TradeThought } from '../src/types/game'
import { runDays } from './helpers'

const thought = (change: Partial<TradeThought> = {}): TradeThought => ({
  price: 10, signals: { news: 0.01, reports: -0.05 }, expected: -0.04, believed: 0.2, tempted: 0, trap: null, read: {}, ...change,
})
const position = (openedTick: number, change: Partial<TradeThought> = {}): DeskPosition => ({
  traderId: 'tess', accountId: 'firm', assetId: 'a', shares: 1, costBasis: 10, costs: 0, openedTick, research: null, thought: thought(change),
})
const withTrader = (skill: number, seed = 1): GameState => {
  const model = STAFF_CANDIDATES.find(({ role }) => role === 'trader')!
  const skills = Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill]))
  return { ...createInitialState(seed), staff: [createStaffMember({ ...model, id: 'tess', name: 'Tess', skills, traits: [] }, 'firm')] }
}

test('there is a lesson for everything that a trader can get wrong', () => {
  expect(Object.keys(MISTAKES).sort()).toEqual([HYPE, RUMOUR, ...SIGNALS.map(({ id }) => id)].sort())
})

test('the mistake is what made them expect too much', () => {
  expect(findMistake(thought({ read: { news: 0.02 } }))).toBe('reports')
  expect(findMistake(thought({ read: { news: 0.12, reports: -0.05 } }))).toBe('news')
  expect(findMistake(thought({ read: { news: 0.02 }, trap: HYPE, tempted: 0.3 }))).toBe(HYPE)
  // They saw it all, or it was a good idea.
  expect(findMistake(thought({ read: { news: 0.01, reports: -0.05 } }))).toBeNull()
  expect(findMistake(thought({ expected: 0.2, trap: HYPE, tempted: 0.3 }))).toBeNull()
})

test('good traders see their mistakes more often, most of all after a loss', () => {
  const state = withTrader(20)
  const learned = (honesty: number, profit = -5) =>
    Array.from({ length: 500 }, (_, i) => reviewTrade(state, position(i), profit, honesty).mistake).filter((m) => m?.isLearned).length
  expect(learned(1)).toBeGreaterThan(0)
  expect(learned(50)).toBeGreaterThan(2 * learned(1))
  expect(learned(99)).toBeGreaterThan(learned(50))
  expect(learned(50, 5)).toBeLessThan(0.8 * learned(50))
  expect(learned(50, 5)).toBeGreaterThan(5 * learned(1, 5))
  // A part of it is still open.
  const open = { ...state, desk: { ...state.desk, positions: [position(1)] } }
  expect(reviewTrade(open, position(1), -5, 99).mistake).toBeNull()
})

test('each lesson helps with its own matter only, and never without end', () => {
  const taught = (times: number): GameState => ({ ...withTrader(20), mistakes: { tess: { [HYPE]: times, news: times } } })
  expect(getTrapLeft(taught(0), 'tess', HYPE)).toBe(1)
  expect(getTrapLeft(taught(5), 'tess', HYPE)).toBeLessThan(1)
  expect(getTrapLeft(taught(1e6), 'tess', HYPE)).toBeGreaterThan(0)
  expect(getTrapLeft(taught(5), 'tess', RUMOUR)).toBe(1)
  expect(getTaughtSkill(taught(5), 'tess', 'news', 20)).toBeGreaterThan(20)
  expect(getTaughtSkill(taught(1e6), 'tess', 'news', 20)).toBeLessThan(60)
  expect(getTaughtSkill(taught(5), 'tess', 'value', 20)).toBe(20)
  expect(getTaughtSkill(taught(5), 'tess', 'news', 99)).toBe(99)
})

test('a beginner learns in a real game, tells it, and it survives a save', { tags: 'slow', timeout: 120_000 }, () => {
  let state = withTrader(25)
  const told = () => state.desk.trades.find(({ mistake }) => mistake?.isLearned)
  for (let day = 0; day < 6_000 && !told(); day += 50) state = runDays(state, 50)
  const trade = told()
  expect(trade).toBeDefined()
  const lines = getTradeStory(trade!)!.chapters.flatMap((chapter) => chapter.lines)
  expect(lines).toContainEqual({ label: 'What they learned', parts: [{ text: MISTAKES[trade!.mistake!.matter]!.lesson, change: null }] })
  expect(getLearnedView(state, 'tess').length).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.mistakes).toEqual(state.mistakes)
  expect(loaded?.desk.trades.find(({ mistake }) => mistake?.isLearned)).toEqual(trade)
  const fired = fireStaff(state, 'tess')
  expect(fired.ok && fired.state.mistakes).toEqual({})
})

test('unknown people and mistakes in a save are dropped', () => {
  const raw = { ...withTrader(20), mistakes: { gone: { news: 2 }, tess: { news: 3, toString: 4, aliens: 1, value: 'x' } } }
  expect(migrateSave(JSON.parse(JSON.stringify(raw)))?.mistakes).toEqual({ tess: { news: 3 } })
})
