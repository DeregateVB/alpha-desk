import { expect, test } from 'vitest'
import { EQUIPMENT } from '../src/data/equipment'
import { RESCUE_FEE, RESCUE_LOAN, RESCUE_REPAY_FROM } from '../src/data/config'
import { setAccount } from '../src/engine/accounts'
import { takeRescueLoan } from '../src/engine/actions'
import { getRescueDebt } from '../src/engine/rescue'
import { migrateSave } from '../src/engine/save'
import { getHudView, getRescueView } from '../src/engine/selectors'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const createFirm = (cash: number, unpaid = 0): GameState => {
  const state = createInitialState(1)
  const { firm } = state.accounts
  return setAccount(state, { ...firm, cash, upkeep: { ...firm.upkeep, unpaid } })
}

const borrow = (state: GameState): GameState => {
  const result = takeRescueLoan(state)
  if (!result.ok) throw new Error(result.error)
  return result.state
}

test('a broke firm gets one loan, which also settles its unpaid costs', () => {
  const state = borrow(createFirm(0, 800))
  expect(state.accounts.firm.cash).toBeCloseTo(RESCUE_LOAN)
  expect(state.accounts.firm.upkeep.unpaid).toBe(0)
  const owed = (RESCUE_LOAN + 800) * (1 + RESCUE_FEE)
  expect(getRescueDebt(state)).toBeCloseTo(owed)
  expect(getHudView(state).netWorth).toBeCloseTo(RESCUE_LOAN - owed)

  const brokeAgain = { ...createFirm(0), rescue: { owed: 0 } }
  expect(getRescueView(brokeAgain).offer).toBeNull()
  expect(takeRescueLoan(brokeAgain).ok).toBe(false)
})

test('the bank does not help a firm that can help itself', () => {
  expect(takeRescueLoan(createFirm(RESCUE_LOAN)).ok).toBe(false)
  const broke = createFirm(0)
  const item = EQUIPMENT.find(({ levels }) => levels[0].cost > 2_000)
  if (!item) throw new Error('No gear is worth enough')
  const office = { ...broke.office, owned: [{ itemId: item.id, level: 1 }] }
  expect(takeRescueLoan({ ...broke, office }).ok).toBe(false)
})

test('the loan is paid back only from what is above the limit, until nothing is owed', () => {
  const poor = { ...createFirm(RESCUE_REPAY_FROM), rescue: { owed: 6_000 } }
  expect(getRescueDebt(runDays(poor, 5))).toBe(6_000)

  const rich = runDays({ ...createFirm(100_000), rescue: { owed: 6_000 } }, 5)
  expect(rich.rescue).toEqual({ owed: 0 })
  expect(rich.accounts.firm.cash).toBeCloseTo(94_000)
})

test('the loan survives a reload, and older saves have none', () => {
  const state = borrow(createFirm(0))
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.rescue).toEqual(state.rescue)
  const { rescue: _none, ...old } = state
  expect(migrateSave(JSON.parse(JSON.stringify(old)))?.rescue).toBeNull()
})
