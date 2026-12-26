import { expect, test } from 'vitest'
import { KNOWLEDGE_DAYS } from '../src/data/config'
import { SECTORS } from '../src/data/sectors'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { assignStaff } from '../src/engine/actions'
import { getDepth, getExpertBook, getExpertView, getFavourite, getHome } from '../src/engine/experts'
import { getClimate } from '../src/engine/fieldClimate'
import { getFieldBonus } from '../src/engine/knowledge'
import { getMarket } from '../src/engine/listings'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'

const model = STAFF_CANDIDATES.find(({ role }) => role === 'trader')
if (!model) throw new Error('Nobody to test with')

const people = Array.from({ length: 300 }, (_, i) => ({ ...createStaffMember(model), id: `trader-${i}` }))

/** An expert in energy, whose companies moved by so much for reasons of their own. */
function createExpert(move: number) {
  const base = { ...createInitialState(4), staff: [createStaffMember(model!)] }
  const assigned = assignStaff(base, model!.id, { scope: 'sector', sector: 'Energy' })
  if (!assigned.ok) throw new Error(assigned.error)
  const assets = { ...base.assets }
  for (const { id, sector } of getMarket(base).stocks) {
    assets[id] = { ...assets[id]!, moves: { market: 0.5, sector: sector === 'Energy' ? move : 0 } }
  }
  const state: GameState = { ...assigned.state, assets, knowledge: { [model!.id]: { Energy: 9 * KNOWLEDGE_DAYS } } }
  return { state, member: state.staff[0]! }
}

test('some go deep and some like variety, and they like different industries', () => {
  const depths = people.map(getDepth)
  expect(depths.filter((depth) => depth > 0).length).toBeGreaterThan(150)
  expect(depths.filter((depth) => depth < 0).length).toBeGreaterThan(60)
  const counts = SECTORS.map(({ id }) => people.filter((person) => getFavourite(person) === id).length)
  expect(Math.min(...counts)).toBeGreaterThan(5)
  expect(Math.max(...counts)).toBeLessThan(75)
})

test('an expert depends on how the industry does next to the others', () => {
  const [good, usual, bad] = [0.2, 0, -0.2].map(createExpert)
  expect(getClimate(good!.state, 'Energy')).toBe(1)
  expect(getClimate(usual!.state, 'Energy')).toBeCloseTo(0)
  expect(getClimate(bad!.state, 'Energy')).toBe(-1)
  const [more, same, less] = [good, usual, bad].map((is) => getExpertBook(is!.state, is!.member))
  expect(more).toBeGreaterThan(1.3)
  expect(same).toBeCloseTo(1)
  expect(less).toBeLessThan(0.7)
  expect(getFieldBonus(good!.state, good!.member, 'Energy').contacts).toBeGreaterThan(getFieldBonus(usual!.state, usual!.member, 'Energy').contacts)
  expect(getFieldBonus(bad!.state, bad!.member, 'Energy').contacts).toBe(0)
})

test('they feel at home in what they know, and an expert stays one while working elsewhere', () => {
  const { state, member } = createExpert(0)
  expect(getHome(state, member, { scope: 'sector', sector: 'Energy' })).toBeGreaterThan(getHome(state, member, { scope: 'sector', sector: 'Finance' }))
  expect(getHome(state, member, { scope: 'macro' })).toBeLessThan(0)
  expect(getExpertView(state, member)).toMatchObject({ field: 'Energy', isThere: true })
  const wide = { ...member, assignment: { scope: 'macro' as const } }
  expect(getExpertView(state, wide)).toMatchObject({ field: 'Energy', isThere: false, climate: null, moreMoney: 0 })
})
