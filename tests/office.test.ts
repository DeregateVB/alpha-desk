import { expect, test } from 'vitest'
import { EQUIPMENT } from '../src/data/equipment'
import { OFFICE_REFUND_SHARE } from '../src/data/config'
import { OFFICE_TIERS } from '../src/data/offices'
import { setAccount } from '../src/engine/accounts'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { downgradeOffice, fireStaff, upgradeOffice, type ActionResult } from '../src/engine/actions'
import { getSlotUsage } from '../src/engine/office'
import { getOfficeTabView } from '../src/engine/selectors'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const [small, large] = OFFICE_TIERS
if (!large) throw new Error('There is only one office')

const inLargeOffice = (staffCount: number): GameState => {
  const state = createInitialState(1)
  return {
    ...state,
    office: { ...state.office, tierId: large.id },
    staff: STAFF_CANDIDATES.slice(0, staffCount).map((person) => createStaffMember(person)),
  }
}

test('moving down returns part of the price, and moving up and down costs money', () => {
  const empty = inLargeOffice(0)
  const start = setAccount(empty, { ...empty.accounts.firm, cash: large.cost })
  const { cash } = start.accounts.firm
  const moved = unwrap(downgradeOffice(start))
  expect(moved.office.tierId).toBe(small.id)
  expect(moved.accounts.firm.cash).toBeCloseTo(cash + large.cost * OFFICE_REFUND_SHARE)
  expect(moved.journal[0]?.kind).toBe('officeMoved')
  expect(unwrap(upgradeOffice(moved)).accounts.firm.cash).toBeLessThan(cash)
  expect(downgradeOffice(moved).ok).toBe(false)
})

test('a team that does not fit blocks the move until enough people have left', () => {
  const full = inLargeOffice(small.staffSlots + 1)
  expect(downgradeOffice(full).ok).toBe(false)
  expect(getOfficeTabView(full).downgrade?.canMove).toBe(false)
  const fewer = unwrap(fireStaff(full, full.staff[0]?.id ?? ''))
  expect(downgradeOffice(fewer).ok).toBe(true)
})

test('gear without a slot goes to storage and stays owned', () => {
  const state = inLargeOffice(0)
  const ids = EQUIPMENT.map((item) => item.id)
  const owned = ids.map((itemId) => ({ itemId, level: 1 }))
  const packed = { ...state, office: { ...state.office, owned, installedIds: ids } }
  const moved = unwrap(downgradeOffice(packed))
  const { used, total } = getSlotUsage(moved)
  expect(used).toBeLessThanOrEqual(total)
  expect(moved.office.owned).toEqual(owned)
  expect(moved.office.installedIds.length + (getOfficeTabView(packed).downgrade?.toStorage ?? 0)).toBe(ids.length)
})
