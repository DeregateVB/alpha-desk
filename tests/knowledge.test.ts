import { expect, test } from 'vitest'
import { KNOWLEDGE_DAYS } from '../src/data/config'
import { ROLES } from '../src/data/roles'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { assignStaff, startAfk, type ActionResult } from '../src/engine/actions'
import { getContactGain, getFieldBonus, getKnownFields } from '../src/engine/knowledge'
import { getMarket } from '../src/engine/listings'
import { migrateSave } from '../src/engine/save'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffAssignment } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const model = STAFF_CANDIDATES.find(({ role }) => role === 'trader')
const officer = STAFF_CANDIDATES.find(({ role }) => ROLES[role].isPost)
if (!model || !officer) throw new Error('Nobody to test with')

const energy: StaffAssignment = { scope: 'sector', sector: 'Energy' }
const start = (assignment: StaffAssignment, days = 0): GameState => {
  const state = { ...createInitialState(4), staff: [createStaffMember(model), createStaffMember(officer)] }
  const assigned = unwrap(assignStaff(state, model.id, assignment))
  return days > 0 ? { ...assigned, knowledge: { [model.id]: { Energy: days } } } : assigned
}
const getTrader = (state: GameState) => {
  const member = state.staff.find(({ id }) => id === model.id)
  if (!member) throw new Error('Gone')
  return member
}

test('people get to know the industry they work in, and nothing by watching everything', () => {
  const state = runDays(start(energy), 10)
  expect(state.knowledge).toEqual({ [model.id]: { Energy: 10 } })
  expect(runDays(start({ scope: 'macro' }), 10).knowledge).toEqual({})
  const oil = getMarket(state).assets.find(({ sector }) => sector === 'Energy')
  const single = runDays(start({ scope: 'ticker', assetId: oil?.id ?? '' }), 10)
  expect(single.knowledge[model.id]?.Energy).toBe(5)
})

test('nobody forgets, and it leaves with the person', () => {
  const moved = unwrap(assignStaff(start(energy, 100), model.id, { scope: 'sector', sector: 'Finance' }))
  const state = runDays(moved, 3)
  expect(state.knowledge[model.id]).toEqual({ Energy: 100, Finance: 3 })
  expect(runDays({ ...state, staff: [] }, 1).knowledge).toEqual({})
})

test('there is always more to learn, and the next rank is in sight', () => {
  const [half] = getKnownFields(start(energy, KNOWLEDGE_DAYS), getTrader(start(energy)))
  expect(half).toMatchObject({ field: 'Energy', share: 0.5, rank: 'Specialist', next: { rank: 'Expert' } })
  const old = start(energy, 1e6)
  expect(getKnownFields(old, getTrader(old))[0]?.share).toBeLessThan(1)
})

test('contacts sell below the price, and only in the field', () => {
  const state = start(energy, 1e6)
  const trader = getTrader(state)
  const { assets } = getMarket(state)
  const countDeals = (sector: string) => {
    let deals = 0
    for (let tick = 0; tick < 50; tick++) {
      for (const def of assets) {
        if (def.sector === sector && getContactGain({ ...state, tick }, trader, def, 1000) > 0) deals += 1
      }
    }
    return deals / (50 * assets.filter((def) => def.sector === sector).length)
  }
  expect(countDeals('Energy')).toBeCloseTo(getFieldBonus(state, trader, 'Energy').contacts, 1)
  expect(countDeals('Finance')).toBe(0)
  // Watching everything leaves little time for it.
  const wide = unwrap(assignStaff(state, model.id, { scope: 'macro' }))
  expect(getFieldBonus(wide, getTrader(wide), 'Energy').skill).toBeLessThan(getFieldBonus(state, trader, 'Energy').skill / 2)
})

test('what a contact takes off shows in the trade, and the books agree', () => {
  const state = runDays(start(energy, 1e6), 150)
  const deals = state.desk.trades.filter(({ contact }) => contact !== undefined)
  expect(deals.length).toBeGreaterThan(0)
  for (const { assetId, shares, costBasis } of state.desk.positions) {
    const holding = state.accounts.firm.holdings[assetId]
    expect(holding?.shares).toBeCloseTo(shares)
    // Only a clumsy order may lie between them.
    expect(Math.abs((holding?.costBasis ?? 0) - costBasis)).toBeLessThan(costBasis * 0.02)
  }
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded?.knowledge).toEqual(state.knowledge)
  expect(loaded?.desk).toEqual(state.desk)
})

test('people keep learning in AFK mode, and a save drops industries that are gone', () => {
  const away = runDays(unwrap(startAfk(start(energy), 'player')), 5)
  expect(away.knowledge[model.id]?.Energy).toBe(5)
  const raw = JSON.parse(JSON.stringify(start(energy, 7)))
  raw.knowledge[model.id].Whaling = 9
  raw.knowledge.nobody = { Energy: 3 }
  expect(migrateSave(raw)?.knowledge).toEqual({ [model.id]: { Energy: 7 } })
})
