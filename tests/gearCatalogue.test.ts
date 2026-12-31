import { describe, expect, test } from 'vitest'
import { startGame, withCash } from '../balance/setups'
import { EQUIPMENT, GEAR_THEMES } from '../src/data/equipment'
import { GEAR_EFFECT_SIGNS } from '../src/data/gearShopping'
import { buyEquipment, leaveEquipmentKind } from '../src/engine/actions'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { getOfficeTabView } from '../src/engine/selectors'
import type { ActionResult } from '../src/engine/actions'
import type { EquipmentLevel, GameModifiers, GameState } from '../src/types/game'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const SIGNS: Partial<Record<keyof GameModifiers, 1 | -1>> = { ...GEAR_EFFECT_SIGNS, macroLeadTimeTicks: 1 }
/** Below 0 it is worse than nothing, above 0 better. */
const judge = (level: EquipmentLevel) =>
  (Object.entries(level.modifiers) as [keyof GameModifiers, number][]).map(([key, value]) => {
    const neutral = key === 'moraleOffset' || key === 'macroLeadTimeTicks' ? 0 : 1
    return Math.sign(value - neutral) * (SIGNS[key] ?? 0)
  })

test('there are 28 items, and every id is used once', () => {
  expect(EQUIPMENT).toHaveLength(28)
  const ids = EQUIPMENT.flatMap(({ id, kinds = [] }) => [id, ...kinds.map((kind) => kind.id)])
  expect(new Set(ids).size).toBe(ids.length)
  for (const { theme } of EQUIPMENT) expect(GEAR_THEMES.map(({ id }) => id)).toContain(theme)
})

describe.each(EQUIPMENT.map((item) => [item.name, item] as const))('%s', (_, item) => {
  test('has three common levels that only help, and two directions of three that give something up', () => {
    expect(item.levels).toHaveLength(3)
    expect(item.kinds).toHaveLength(2)
    for (const level of item.levels) expect(judge(level).every((sign) => sign > 0)).toBe(true)
    for (const { levels } of item.kinds ?? []) {
      expect(levels).toHaveLength(3)
      const last = levels[2]!
      expect(judge(last)).toContain(1)
      // Something gets worse, or the upkeep is the price.
      const other = item.kinds!.find((kind) => kind.levels !== levels)!.levels[2]!
      const isDear = last.upkeepPerMinute > other.upkeepPerMinute
      const top = item.levels[2]!
      const loses = (Object.entries(top.modifiers) as [keyof GameModifiers, number][]).some(([key, value]) => {
        const neutral = key === 'moraleOffset' || key === 'macroLeadTimeTicks' ? 0 : 1
        return ((last.modifiers[key] ?? neutral) - value) * (SIGNS[key] ?? 0) < 0
      })
      expect(judge(last).includes(-1) || isDear || loses).toBe(true)
    }
  })
  test('every effect does something in the game', () => {
    const dormant = new Set(getOfficeTabView(startGame(1)).bonusRows.filter((row) => row.dormant).map(({ label }) => label))
    expect([...dormant]).toEqual([])
    for (const { modifiers } of [...item.levels, ...(item.kinds ?? []).flatMap(({ levels }) => levels)]) {
      expect(Object.keys(modifiers).every((key) => Object.hasOwn(SIGNS, key))).toBe(true)
    }
  })
})

test('a new item can be bought to the top, changes direction for part of the price, and survives a reload', () => {
  let state = withCash(startGame(3), 1e9)
  for (let i = 0; i < 3; i++) state = unwrap(buyEquipment(state, 'iceberg-slicer'))
  expect(getModifiers(state).clumsyMult).toBeLessThan(1)
  for (let i = 0; i < 3; i++) state = unwrap(buyEquipment(state, 'iceberg-slicer', 'stealth-tranche'))
  expect(getModifiers(state).slippageMult).toBeLessThan(0.7)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))!.office).toEqual(state.office)
  const { cash } = state.accounts.firm
  const left = unwrap(leaveEquipmentKind(state, 'iceberg-slicer'))
  expect(left.accounts.firm.cash).toBeGreaterThan(cash)
  expect(left.office.owned[0]).toEqual({ itemId: 'iceberg-slicer', level: 3 })
})
