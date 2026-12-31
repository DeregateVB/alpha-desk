import { expect, test } from 'vitest'
import { createAt } from '../balance/stations'
import { GEAR_REVIEW_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { EQUIPMENT } from '../src/data/equipment'
import { GEAR_BUDGETS, GEAR_WISHES } from '../src/data/gearShopping'
import { setGearShopping } from '../src/engine/actions'
import { shopForGear } from '../src/engine/gearShopping'
import { getSlotUsage } from '../src/engine/office'
import { migrateSave } from '../src/engine/save'
import type { GameState } from '../src/types/game'

const withCash = (cash: number): GameState => {
  const state = createAt(15)(1)
  const { firm } = state.accounts
  return {
    ...state,
    savings: {},
    accounts: { ...state.accounts, firm: { ...firm, cash } },
    office: { ...state.office, owned: [], installedIds: [] },
  }
}

const allow = (state: GameState, wishId = GEAR_WISHES[0]!.id): GameState => {
  const result = setGearShopping(state, { share: GEAR_BUDGETS.at(-1)!, wishId })
  if (!result.ok) throw new Error(result.error)
  return result.state
}

function shop(state: GameState, times: number): GameState {
  const step = GEAR_REVIEW_DAYS * TICKS_PER_DAY
  let next = { ...state, tick: Math.ceil(state.tick / step) * step }
  for (let i = 0; i < times; i++) next = shopForGear({ ...next, tick: next.tick + step })
  return next
}

test('nothing is bought before the player allows it, or for more than allowed', () => {
  expect(shop(withCash(1e7), 5).office.owned).toEqual([])
  expect(shop(allow(withCash(1_000)), 5).office.owned).toEqual([])
})

test('it fills the slots with common levels and leaves the directions to the player', () => {
  const done = shop(allow(withCash(1e8)), 60)
  expect(done.office.owned.length).toBeGreaterThan(0)
  expect(done.office.installedIds).toHaveLength(done.office.owned.length)
  expect(getSlotUsage(done).used).toBeLessThanOrEqual(getSlotUsage(done).total)
  for (const { itemId, level, kindId } of done.office.owned) {
    expect(kindId).toBeUndefined()
    expect(level).toBe(EQUIPMENT.find(({ id }) => id === itemId)!.levels.length)
  }
})

test('what the player wants first is bought first more often', () => {
  const teaches = (id?: string) => {
    const { traderXpMult, analystXpMult } = EQUIPMENT.find((item) => item.id === id)?.levels[0]?.modifiers ?? {}
    return traderXpMult !== undefined || analystXpMult !== undefined
  }
  const countLearning = (wishId: string) =>
    Array.from({ length: 60 }, (_, i) => {
      const state = allow(withCash(1e7), wishId)
      const housekeeping = { ...state.office.housekeeping, rngState: 7919 * (i + 1) }
      return shop({ ...state, office: { ...state.office, housekeeping } }, 1).office.shopping?.last?.itemId
    }).filter(teaches).length
  const [wanted, not] = [countLearning('learning'), countLearning('rest')]
  expect(wanted, `${wanted} against ${not} of 60`).toBeGreaterThan(not + 10)
})

test('it survives saving, and an unknown budget turns it off', () => {
  const state = shop(allow(withCash(1e7)), 1)
  const raw = JSON.parse(JSON.stringify(state))
  expect(migrateSave(raw)!.office.shopping).toEqual(state.office.shopping)
  raw.office.shopping.share = 0.123
  expect(migrateSave(raw)!.office.shopping).toBeUndefined()
})
