import { afterEach, expect, test } from 'vitest'
import { ASSETS_BY_ID } from '../src/data/assets'
import { MEMORIES_KEPT, MEMORY_HALF_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { fireStaff } from '../src/engine/actions'
import { decide } from '../src/engine/decision'
import { getDrive } from '../src/engine/lifeGoals'
import { findMemory, getMemoriesView, getMemoryLeans, noteMemory } from '../src/engine/memories'
import { migrateSave } from '../src/engine/save'
import { setSwitchedOff } from '../src/engine/switches'
import type { DeskPosition, GameState, StaffMember } from '../src/types/game'
import { createPerson, withStaff } from './helpers'

const trader = createPerson('trader', 'tess', 50)
const start = withStaff(3, trader)
const stocks = [...ASSETS_BY_ID.values()].filter(({ id, kind }) => kind === 'stock' && start.assets[id])
const [def] = stocks
if (!def) throw new Error('No stocks')
const trade = (assetId: string): DeskPosition => ({ traderId: trader.id, accountId: 'firm', assetId, shares: 1, costBasis: 100, costs: 0, openedTick: 0, research: null })
const later = (state: GameState, days: number): GameState => ({ ...state, tick: state.tick + days * TICKS_PER_DAY })
const getPull = (state: GameState, person: StaffMember = trader) => getMemoryLeans(state, person, def, 1).memory ?? 0
const hurt = noteMemory(start, trade(def.id), -25)
const rich = noteMemory(start, trade(def.id), 40)

afterEach(() => setSwitchedOff([]))

test('a big loss pushes away from a stock and a big win pulls towards it', () => {
  expect(getPull(hurt)).toBeLessThan(0)
  expect(getPull(rich)).toBeGreaterThan(0)
  // Whoever still holds it would rather sell what hurt them.
  expect(getMemoryLeans(hurt, trader, def, -1).memory).toBeGreaterThan(0)
  expect(getMemoryLeans(hurt, trader, { id: 'x', sector: 'y' as typeof def.sector }, 1)).toEqual({})
  // Another company of the industry reminds them of it, but less.
  const near = getMemoryLeans(hurt, trader, { id: 'x', sector: def.sector }, 1).memory ?? 0
  expect(near).toBeLessThan(0)
  expect(near).toBeGreaterThan(getPull(hurt))
  expect(noteMemory(start, trade(def.id), -3)).toBe(start)
})

test('it never forbids: a clear chance still wins, and a small one does not', () => {
  const pick = (value: number) =>
    decide(1, [{ choice: 'buy', value, scale: 40, isKnown: true, belief: { estimate: value, tempted: 0, alone: value }, leans: getMemoryLeans(hurt, trader, def, 1) }], 50, getDrive(hurt, trader)).picked
  expect(pick(1)).toBeNull()
  expect(pick(20)).not.toBeNull()
})

test('it fades and is forgotten', () => {
  expect(getPull(later(hurt, MEMORY_HALF_DAYS))).toBeCloseTo(getPull(hurt) / 2)
  expect(findMemory(later(hurt, 6 * MEMORY_HALF_DAYS), trader.id, def.id)).toBeNull()
})

test('good risk control and courage take the pain out of it', () => {
  expect(getPull(hurt, { ...trader, skills: { ...trader.skills, riskControl: 95 } })).toBeGreaterThan(getPull(hurt))
  expect(getPull(hurt, { ...trader, skills: { ...trader.skills, riskControl: 5 } })).toBeLessThan(getPull(hurt))
})

test('only the strongest stay, one for each stock', () => {
  const many = stocks.slice(0, MEMORIES_KEPT + 3).reduce((state, { id }, i) => noteMemory(state, trade(id), -8 - i), start)
  const list = many.memories[trader.id] ?? []
  expect(list).toHaveLength(MEMORIES_KEPT)
  expect(list.some(({ assetId }) => assetId === def.id)).toBe(false)
  expect(noteMemory(hurt, trade(def.id), 14)).toBe(hurt)
  expect(noteMemory(later(hurt, 3 * MEMORY_HALF_DAYS), trade(def.id), 30).memories[trader.id]).toHaveLength(1)
})

test('it is on their card, and goes when they go or when it is switched off', () => {
  expect(getMemoriesView(hurt, trader)?.list).toMatchObject([{ name: def.name, gain: -0.25, daysAgo: 0 }])
  const fired = fireStaff(hurt, trader.id)
  expect(fired.ok && fired.state.memories).toEqual({})
  setSwitchedOff(['feature:memories'])
  expect(getPull(hurt)).toBe(0)
  expect(getMemoriesView(hurt, trader)).toBeNull()
  expect(noteMemory(start, trade(def.id), -25)).toBe(start)
})

test('a save keeps them, an older one has none, and nonsense is dropped', () => {
  const saved = JSON.parse(JSON.stringify(hurt))
  expect(migrateSave(saved)?.memories).toEqual(hurt.memories)
  saved.memories = { [trader.id]: [{ assetId: 3 }, 'x', { assetId: def.id, gain: 'a', strength: 1 }], nobody: hurt.memories[trader.id] }
  expect(migrateSave(saved)?.memories).toEqual({})
  delete saved.memories
  expect(migrateSave(saved)?.memories).toEqual({})
})
