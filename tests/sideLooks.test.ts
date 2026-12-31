import { afterEach, expect, test, vi } from 'vitest'
import { createAt } from '../balance/stations'
import { EXTRA_THOUGHTS_PER_DAY, MOST_THOUGHTS } from '../src/data/config'
import { getSideThoughts } from '../src/engine/desk/sideLooks'
import { releasePositions } from '../src/engine/positions'
import { migrateSave } from '../src/engine/save'
import { runDays } from './helpers'

const asked = vi.hoisted(() => ({ value: 1 }))
vi.mock('../src/data/config', async (load) => {
  const real = await load<typeof import('../src/data/config')>()
  return Object.defineProperty({ ...real }, 'THOUGHTS_AT_ONCE', { get: () => asked.value, enumerable: true })
})
afterEach(() => { asked.value = 1 })

test('it is off, and never more than the cap', () => {
  expect(getSideThoughts()).toBe(0)
  expect(getSideThoughts(99)).toBe(MOST_THOUGHTS - 1)
  expect(getSideThoughts(0)).toBe(0)
  expect(runDays(createAt(50)(1), 20).desk.sideLooks).toBeUndefined()
})

test('with more than one, traders study several different things, and the save keeps them', () => {
  asked.value = 99
  let state = createAt(50)(1)
  let seen = 0
  for (let day = 0; day < 60; day++) {
    const before = state.desk.sideLooks ?? {}
    state = runDays(state, 1)
    const side = Object.entries(state.desk.sideLooks ?? {})
    seen = Math.max(seen, ...side.map(([, looks]) => looks.length))
    const started = side.reduce((sum, [id, looks]) => sum + looks.filter((look) => !(before[id] ?? []).includes(look)).length, 0)
    expect(started).toBeLessThanOrEqual(EXTRA_THOUGHTS_PER_DAY)
    for (const [id, looks] of side) {
      const all = [state.desk.looks[id], ...looks].flatMap((look) => (look?.subject ? [`${look.subject.assetId}:${look.subject.action}`] : []))
      expect(new Set(all).size).toBe(all.length)
      expect(looks.length).toBeLessThan(MOST_THOUGHTS)
    }
  }
  expect(seen).toBeGreaterThan(0)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))!.desk.sideLooks).toEqual(state.desk.sideLooks)
  const [id] = Object.keys(state.desk.sideLooks ?? {})
  if (id) expect(releasePositions(state, id).desk.sideLooks).not.toHaveProperty(id)
})
