import { expect, test } from 'vitest'
import { EQUIPMENT } from '../src/data/equipment'
import { OFFICES, OFFICE_TIERS } from '../src/data/offices'
import { PERKS } from '../src/data/perks'
import { SITE_UPGRADES } from '../src/data/siteUpgrades'
import { getKeySalary } from '../src/engine/keyPeople'
import { BASE_MODIFIERS, getModifiers, OFFSET_KEYS } from '../src/engine/modifiers'
import { MAX_CHANCE } from '../src/data/config'
import { getSalary } from '../src/engine/person'
import { capChance, stackModifiers, stackMults } from '../src/engine/stacking'
import { createInitialState } from '../src/engine/state'

const repeat = (factor: number, times: number) => stackMults(Array<number>(times).fill(factor))

test('bonuses of one kind add up instead of multiplying', () => {
  expect(repeat(1.1, 10)).toBeCloseTo(2)
  expect(stackMults([1.2, 1.3])).toBeCloseTo(1.5)
})

test('one bonus alone does exactly what it says', () => {
  for (const factor of [0.4, 0.85, 1, 1.3, 2.5]) expect(stackMults([factor])).toBeCloseTo(factor)
  expect(stackMults([])).toBe(1)
})

test('costs get smaller and smaller, but never reach zero', () => {
  // Two cuts to a half are worth 100% each, so a third of the cost is left.
  expect(repeat(0.5, 2)).toBeCloseTo(1 / 3)
  expect(repeat(0.5, 100)).toBeGreaterThan(0)
  expect(repeat(0.5, 100)).toBeLessThan(repeat(0.5, 99))
})

test('a downside takes back a bonus of the same size, in any order', () => {
  expect(stackMults([1.25, 0.8])).toBeCloseTo(1)
  expect(stackMults([0.8, 1.5, 0.7])).toBeCloseTo(stackMults([1.5, 0.7, 0.8]))
})

test('broken numbers are left out', () => {
  expect(stackMults([1.2, NaN, Infinity, 0, -1])).toBeCloseTo(1.2)
})

test('offsets add up as they are, and missing keys change nothing', () => {
  const base = { feeMult: 1, moraleOffset: 0 }
  const parts = [{ feeMult: 1.1 }, { feeMult: 1.1, moraleOffset: 0.02 }, { moraleOffset: 0.03 }]
  const result = stackModifiers(base, parts, new Set(['moraleOffset'] as const))
  expect(result.feeMult).toBeCloseTo(1.2)
  expect(result.moraleOffset).toBeCloseTo(0.05)
  expect(base).toEqual({ feeMult: 1, moraleOffset: 0 })
})

test('no chance is ever certain', () => {
  expect(capChance(0.5)).toBe(0.5)
  expect(capChance(3)).toBe(MAX_CHANCE)
  expect(MAX_CHANCE).toBeLessThan(1)
})

test('the pipelines of the firm, a person and key people stack the same way', () => {
  const state = createInitialState(1)
  const office = OFFICE_TIERS.at(-1)
  const [gear] = EQUIPMENT.filter(({ levels }) => levels.some(({ modifiers }) => modifiers.feeMult))
  if (!office || !gear) throw new Error('Content is missing')
  const rich = {
    ...state,
    office: { ...state.office, tierId: office.id, owned: [{ itemId: gear.id, level: 1 }], installedIds: [gear.id] },
  }
  const parts = [office.modifiers?.feeMult ?? 1, gear.levels[0]?.modifiers.feeMult ?? 1]
  expect(getModifiers(rich).feeMult).toBeCloseTo(stackMults(parts))

  const costly = PERKS.filter(({ modifiers }) => modifiers.salaryMult).slice(0, 3)
  const perks = costly.map(({ id }) => id)
  const wage = stackMults(costly.map(({ modifiers }) => modifiers.salaryMult ?? 1))
  expect(getSalary({ salaryPerMinute: 100, perks } as Parameters<typeof getSalary>[0])).toBeCloseTo(100 * wage)
  expect(getKeySalary({ salaryAnnual: 100, perks } as Parameters<typeof getKeySalary>[0])).toBeCloseTo(100 * wage)
})

test('every factor in the data can be stacked', () => {
  const all = [
    ...PERKS.flatMap(({ id, modifiers, firmModifiers, factoryModifiers, companyModifiers }) =>
      [modifiers, firmModifiers, factoryModifiers, companyModifiers].map((entry) => ({ id, entry })),
    ),
    ...OFFICES.map(({ id, modifiers }) => ({ id, entry: modifiers })),
    ...EQUIPMENT.flatMap(({ id, levels, kinds = [] }) =>
      [...levels, ...kinds.flatMap((kind) => kind.levels)].map(({ modifiers }) => ({ id, entry: modifiers }))),
    ...SITE_UPGRADES.map(({ id, effects }) => ({ id, entry: effects })),
  ]
  for (const { id, entry } of all) {
    for (const [key, value] of Object.entries(entry ?? {})) {
      if (key.endsWith('Mult')) expect(value, `${id}: ${key}`).toBeGreaterThan(0)
    }
  }
  // Whatever is not an offset starts at 1.
  for (const [key, value] of Object.entries(BASE_MODIFIERS)) {
    expect(value, key).toBe(OFFSET_KEYS.has(key as keyof typeof BASE_MODIFIERS) ? 0 : 1)
  }
})
