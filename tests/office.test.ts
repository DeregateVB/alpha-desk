import { afterEach, describe, expect, test } from 'vitest'
import { EQUIPMENT } from '../src/data/equipment'
import { EQUIPMENT_RESALE_SHARE, OFFICE_REFUND_SHARE } from '../src/data/config'
import { OFFICE_TIERS } from '../src/data/offices'
import { setAccount } from '../src/engine/accounts'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { buyEquipment, downgradeOffice, fireStaff, leaveEquipmentKind, upgradeOffice, type ActionResult } from '../src/engine/actions'
import { getDeskCapacity } from '../src/engine/desk'
import { BASE_MODIFIERS, OFFSET_KEYS } from '../src/engine/modifiers'
import { getInstalledLevels, getSlotUsage } from '../src/engine/office'
import { migrateSave } from '../src/engine/save'
import { readGoal } from '../src/engine/savings'
import { BONUS_INFO, getOfficeTabView } from '../src/engine/selectors'
import { stackModifiers } from '../src/engine/stacking'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState } from '../src/types/game'

afterEach(() => setSwitchedOff())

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

describe('directions of gear', () => {
  const [item] = EQUIPMENT.filter(({ kinds = [] }) => kinds.length > 1)
  const [first, second] = item?.kinds ?? []
  if (!item || !first || !second) throw new Error('No item has directions')
  const common = item.levels.length
  const rich = (level: number, kindId?: string): GameState => {
    const state = inLargeOffice(0)
    const owned = [{ itemId: item.id, level, ...(kindId && { kindId }) }]
    const firm = { ...state.accounts.firm, cash: 1e9 }
    return { ...setAccount(state, firm), office: { ...state.office, owned, installedIds: [item.id] } }
  }
  const getView = (state: GameState) => getOfficeTabView(state).equipment.find(({ id }) => id === item.id)
  const load = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))?.office

  test('every direction gives something up, and none is better at everything', () => {
    for (const { kinds = [] } of EQUIPMENT) {
      const tops = kinds.map(({ levels }) => stackModifiers(BASE_MODIFIERS, [levels.at(-1)?.modifiers ?? {}], OFFSET_KEYS))
      for (const top of tops) {
        for (const other of tops.filter((o) => o !== top)) {
          const isBetter = BONUS_INFO.some(({ key, isLessBetter }) => (isLessBetter ? top[key] < other[key] : top[key] > other[key]))
          expect(isBetter).toBe(true)
        }
      }
    }
  })

  test('the player has to pick one after the last common level, and stays with it', () => {
    const start = rich(common)
    expect(getView(start)?.next).toBeNull()
    expect(getView(start)?.directions.map(({ id }) => id)).toEqual(item.kinds?.map(({ id }) => id))
    expect(buyEquipment(start, item.id).ok).toBe(false)
    expect(buyEquipment(start, item.id, 'nonsense').ok).toBe(false)

    const picked = unwrap(buyEquipment(start, item.id, first.id))
    expect(picked.office.owned).toEqual([{ itemId: item.id, level: common + 1, kindId: first.id }])
    expect(getInstalledLevels(picked)).toEqual([first.levels[0]])
    expect(getView(picked)?.directions).toEqual([])
    // Another direction is not possible on the side.
    expect(getInstalledLevels(unwrap(buyEquipment(picked, item.id, second.id)))).toEqual([first.levels[1]])
    expect(buyEquipment(rich(common + first.levels.length, first.id), item.id).ok).toBe(false)
  })

  test('nobody can pick one before that', () => {
    const state = unwrap(buyEquipment(rich(1), item.id, first.id))
    expect(state.office.owned).toEqual([{ itemId: item.id, level: 2 }])
  })

  test('going another way returns part of the price and keeps the common levels', () => {
    const start = rich(common + 2, first.id)
    const left = unwrap(leaveEquipmentKind(start, item.id))
    expect(left.office.owned).toEqual([{ itemId: item.id, level: common }])
    const paid = (first.levels[0]?.cost ?? 0) + (first.levels[1]?.cost ?? 0)
    expect(left.accounts.firm.cash - start.accounts.firm.cash).toBeCloseTo(paid * EQUIPMENT_RESALE_SHARE)
    expect(left.office.installedIds).toEqual([item.id])
    expect(leaveEquipmentKind(left, item.id).ok).toBe(false)
  })

  test('a direction stays in a save, and one that no longer exists leaves the common levels', () => {
    expect(load(rich(common + 2, first.id))?.owned).toEqual([{ itemId: item.id, level: common + 2, kindId: first.id }])
    expect(load(rich(common + 2, 'gone'))?.owned).toEqual([{ itemId: item.id, level: common }])
    expect(load(rich(common))?.owned).toEqual([{ itemId: item.id, level: common }])
  })

  test('switched off, it works as its last common level and stays owned', () => {
    const state = rich(common + 2, first.id)
    setSwitchedOff(['feature:gearKinds'])
    expect(getInstalledLevels(state)).toEqual([item.levels.at(-1)])
    expect(getView(state)?.directions).toEqual([])
    expect(load(state)?.owned).toEqual(state.office.owned)
    expect(buyEquipment(state, item.id).ok).toBe(false)
  })

  test('the savings list knows a direction, until the player goes another way', () => {
    const args = [item.id, common + 1, first.id]
    expect(readGoal(rich(common), 'firm', { kind: 'gear', args })?.label).toContain(first.name)
    expect(readGoal(rich(common, second.id), 'firm', { kind: 'gear', args })).toBeNull()
  })

  test('traders handle more money with the right gear', () => {
    const [candidate] = STAFF_CANDIDATES.filter(({ role }) => role === 'trader')
    if (!candidate) throw new Error('No trader')
    const state = { ...rich(0), staff: [createStaffMember(candidate, 'firm')] }
    const kind = EQUIPMENT.flatMap((e) => (e.kinds ?? []).map((k) => ({ e, k }))).find(({ k }) => (k.levels[0].modifiers.bookLimitMult ?? 1) > 1)
    if (!kind) throw new Error('No such gear')
    const owned = [{ itemId: kind.e.id, level: kind.e.levels.length + 1, kindId: kind.k.id }]
    const plain = { ...state, office: { ...state.office, owned: [], installedIds: [] } }
    const geared = { ...state, office: { ...state.office, owned, installedIds: [kind.e.id] } }
    expect(getDeskCapacity(geared, 'firm') / getDeskCapacity(plain, 'firm')).toBeCloseTo(kind.k.levels[0].modifiers.bookLimitMult ?? 0)
  })
})
