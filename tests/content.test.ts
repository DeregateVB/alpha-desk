import { expect, test } from 'vitest'
import { ASSETS, ASSETS_BY_ID, ETFS, STOCKS } from '../src/data/assets'
import { MARKET_VOLATILITY } from '../src/data/config'
import { EVENTS } from '../src/data/events'
import { PERKS } from '../src/data/perks'
import { ROLES } from '../src/data/roles'
import { SECTORS } from '../src/data/sectors'
import { SPRITES_BY_ID } from '../src/data/sprites'
import { ARCHETYPES_BY_ID, STAFF_CANDIDATES } from '../src/data/staff'
import type { StaffSkill } from '../src/types/game'

/** Checks every registry, so that a mistake in new content shows up at once. */

test('ids are unique', () => {
  for (const list of [ASSETS, SECTORS, EVENTS, PERKS, STAFF_CANDIDATES]) {
    const ids = list.map((entry) => entry.id)
    expect(new Set(ids).size).toBe(ids.length)
  }
  expect(new Set(ASSETS.map((def) => def.ticker)).size).toBe(ASSETS.length)
})

test.each(STOCKS.map((def) => [def.ticker, def] as const))('%s is a sound stock', (_, def) => {
  const sector = SECTORS.find((s) => s.id === def.sector)
  expect(sector).toBeDefined()
  expect(def.company.revenueAnnual * def.company.netMargin).toBeGreaterThan(0)
  expect(def.company.sharesOutstanding).toBeGreaterThan(0)
  const priceEarnings =
    (def.basePrice * def.company.sharesOutstanding) /
    (def.company.revenueAnnual * def.company.netMargin)
  expect(priceEarnings).toBeGreaterThan(4)
  expect(priceEarnings).toBeLessThan(100)
  // The moves it shares with others must fit into its total volatility.
  const shared = Math.hypot(def.beta * MARKET_VOLATILITY, sector?.volatility ?? 0)
  expect(shared).toBeLessThanOrEqual(def.volatility)
})

test.each(ETFS.map((def) => [def.ticker, def] as const))('%s is a sound fund', (_, def) => {
  const total = def.constituents.reduce((sum, { weight }) => sum + weight, 0)
  expect(total).toBeCloseTo(1)
  for (const { assetId } of def.constituents) {
    expect(ASSETS_BY_ID.get(assetId)?.kind).toBe('stock')
  }
})

test('people have the skills of their role', () => {
  for (const person of STAFF_CANDIDATES) {
    expect(ARCHETYPES_BY_ID.get(person.archetypeId)?.role).toBe(person.role)
    expect(Object.keys(person.skills).sort()).toEqual([...ROLES[person.role].skills].sort())
  }
})

test('the skills that count on each scope add up to 1', () => {
  for (const role of Object.values(ROLES)) {
    for (const weights of Object.values(role.scopeWeights)) {
      const entries = Object.entries(weights) as [StaffSkill, number][]
      expect(entries.reduce((sum, [, weight]) => sum + weight, 0)).toBeCloseTo(1)
      for (const [skill] of entries) expect(role.skills).toContain(skill)
    }
  }
})

test('every asset and archetype has a sprite', () => {
  for (const { spriteId } of [...ASSETS, ...ARCHETYPES_BY_ID.values()]) {
    expect(SPRITES_BY_ID.has(spriteId)).toBe(true)
  }
})
