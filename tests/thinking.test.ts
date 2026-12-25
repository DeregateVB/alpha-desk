import { expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { getThoughts } from '../src/engine/desk'
import { getMarket } from '../src/engine/listings'
import { getSize } from '../src/engine/opinions'
import { migrateSave } from '../src/engine/save'
import { SIGNALS } from '../src/engine/signals'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { getNoticeChance, think, type Clue, type Opinion, type Thinker } from '../src/engine/thinking'
import { getOpinionViews } from '../src/engine/tradeStory'
import type { GameState, StaffMember } from '../src/types/game'
import { runDays } from './helpers'

const clue = (skill: number, change: Partial<Clue> = {}): Clue => ({
  id: 'news', value: 0.02, glance: 0.12, skill, hardness: 1, ...change,
})
const thinker = (skill: number, change: Partial<Thinker> = {}): Thinker => ({
  skill, selfKnowledge: skill, scale: 0, usual: 0, isStudied: true, ...change,
})
/** The same matter for many people of one skill. */
const askMany = (skill: number, change: Partial<Thinker> = {}): Opinion[] =>
  Array.from({ length: 2_000 }, (_, i) => think(`person-${i}`, thinker(skill, change), [clue(skill)]))
const average = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

test('skill makes a clue likelier, but never certain or impossible', () => {
  for (const { hardness = 1 } of SIGNALS) {
    const chances = [1, 10, 20, 35, 50, 70, 99].map((skill) => getNoticeChance(skill, hardness, false))
    expect(chances[0]).toBeGreaterThan(0)
    expect(chances.at(-1)).toBeLessThan(1)
    expect([...chances].sort((a, b) => a - b)).toEqual(chances)
    expect(getNoticeChance(50, hardness, true)).toBeGreaterThan(getNoticeChance(50, hardness, false))
  }
  const seen = askMany(50).filter(({ read }) => 'news' in read).length / 2_000
  expect(seen).toBeCloseTo(getNoticeChance(50, 1, true), 1)
})

test('a beginner stops at the first thought, and a master goes on to what is left', () => {
  const read = (skill: number) => average(askMany(skill).flatMap((opinion) => opinion.read['news'] ?? []))
  expect(read(1)).toBeGreaterThan(0.11)
  expect(read(50)).toBeLessThan(0.08)
  expect(read(99)).toBeCloseTo(0.02)
})

test('whoever knows little of themselves feels sure of everything', () => {
  const gap = (opinion: Opinion | undefined) => (opinion ? opinion.sure - opinion.knows : NaN)
  expect(gap(askMany(1)[0])).toBeGreaterThan(0.5)
  expect(gap(askMany(99)[0])).toBeLessThan(0.05)
  // The same little knowledge, but they know that it is little.
  const [honest] = askMany(1, { selfKnowledge: 99 })
  const [proud] = askMany(1)
  expect(honest!.sure).toBeLessThan(proud!.sure / 2)
  expect(getSize({ ...proud!, believed: 0.2 })).toBeGreaterThan(getSize({ ...honest!, believed: 0.2 }))
})

test('the same person thinks the same about the same thing', () => {
  const once = () => think('kevin', thinker(20, { scale: 0.3 }), [clue(20)])
  expect(once()).toEqual(once())
})

function createTrader(id: string, skill: number): StaffMember {
  const model = STAFF_CANDIDATES.find(({ role }) => role === 'trader')!
  const skills = Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill]))
  const person = createStaffMember({ ...model, id, name: id, skills, traits: [], salaryPerMinute: 0 })
  return { ...person, assignment: { scope: 'macro' } }
}

/** One of them has watched a video about trading. The other has done it for decades. */
const meet = (): GameState =>
  runDays({ ...createInitialState(11), staff: [createTrader('video', 4), createTrader('master', 95)] }, 120)

test('on the same market, a master is close to the truth and a beginner only feels so', () => {
  const state = meet()
  const thoughts = getMarket(state).stocks.map((def) => getThoughts(state, 'firm', def).map(({ thought }) => thought))
  const measure = (index: number) => {
    const own = thoughts.map((pair) => pair[index]!)
    return {
      off: average(own.map(({ believed, expected }) => Math.abs(believed - expected))),
      seen: average(own.map(({ read }) => Object.keys(read ?? {}).length)),
      tooSure: average(own.map(({ sure = 0, knows = 0 }) => sure - knows)),
    }
  }
  const [video, master] = [measure(0), measure(1)]
  expect(video.off).toBeGreaterThan(master.off * 4)
  expect(master.seen).toBeGreaterThan(video.seen * 2)
  expect(video.tooSure).toBeGreaterThan(0.5)
  expect(master.tooSure).toBeLessThan(0.15)
})

test('what traders think can be read without giving away what nobody can know', () => {
  const state = meet()
  const reasons = SIGNALS.flatMap(({ buyReason, sellReason }) => [buyReason, sellReason])
  for (const def of getMarket(state).assets) {
    const views = getOpinionViews(state, def.id)
    expect(views.map(({ traderId }) => traderId)).toEqual(['video', 'master'])
    const lines = views.flatMap((view) => view.lines)
    const parts = lines.flatMap((line) => line.parts)
    // Which reasons, but never how much each of them counts.
    for (const { text, change } of parts) if (reasons.includes(text)) expect(change).toBeNull()
    const texts = lines.map(({ label }) => label)
    expect(texts).not.toContain('Really likely then')
    expect(texts).not.toContain('Never thought of')
  }
  expect(getOpinionViews(state, 'nobody')).toEqual([])
})

test('the thoughts behind a trade survive a reload, and older ones stay readable', () => {
  const state = runDays(meet(), 10)
  const [position] = state.desk.positions.filter(({ thought }) => thought)
  expect(position?.thought?.read).toBeDefined()
  const reload = (thought: unknown) =>
    migrateSave(JSON.parse(JSON.stringify({ ...state, desk: { ...state.desk, positions: [{ ...position, thought }] } })))
      ?.desk.positions[0]?.thought
  expect(state.tick % TICKS_PER_DAY).toBe(0)
  expect(reload(position?.thought)).toEqual(position?.thought)
  const { read: _read, knows: _knows, sure: _sure, ...old } = position!.thought!
  expect(reload(old)).toEqual(old)
})

test('a trader without free money gives up a trade for something better', { tags: 'slow', timeout: 120_000 }, () => {
  // Not every market offers something better in time.
  let swaps = 0
  for (const seed of [4, 1, 3]) {
    let state: GameState = { ...createInitialState(seed), staff: [createTrader('master', 90)] }
    for (let day = 0; day < 600 && swaps === 0; day++) {
      state = runDays(state, 1)
      swaps = state.desk.trades.filter(({ reason }) => reason === 'swapped').length
    }
  }
  expect(swaps).toBeGreaterThan(0)
})
