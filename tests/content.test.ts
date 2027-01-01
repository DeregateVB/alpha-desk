import { expect, test } from 'vitest'
import { ASSETS, ASSETS_BY_ID, ETFS, STOCKS } from '../src/data/assets'
import { MARKET_VOLATILITY } from '../src/data/config'
import { EVENTS } from '../src/data/events'
import { GOODS, GOODS_BY_ID } from '../src/data/goods'
import { PERKS } from '../src/data/perks'
import { ROLES } from '../src/data/roles'
import { SECTORS } from '../src/data/sectors'
import { getPriceMove, getPossibleTargets, isHit, isValidTarget } from '../src/engine/events'
import { SPRITES_BY_ID } from '../src/data/sprites'
import { SKILL_TREES } from '../src/data/skillTrees'
import { STAFF_TASKS, STAFF_TYPES } from '../src/data/staffTypes'
import { getSpecialTasks } from '../src/engine/staffTasks'
import { ARCHETYPES_BY_ID, STAFF_CANDIDATES } from '../src/data/staff'
import { WORKER_TIERS } from '../src/data/workers'
import type { EventTarget, GameEventDefinition, StaffSkill } from '../src/types/game'

/** Checks every registry, so that a mistake in new content shows up at once. */

test('ids are unique', () => {
  for (const list of [ASSETS, GOODS, WORKER_TIERS, SECTORS, EVENTS, PERKS, STAFF_CANDIDATES]) {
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
  if (def.goodId) {
    expect(GOODS_BY_ID.get(def.goodId)?.raw).toBe(true)
    expect(def.constituents).toEqual([])
    return
  }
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

test.each(EVENTS.map((event) => [event.id, event] as const))('%s is a sound event', (_, event) => {
  const targets = getPossibleTargets(event, STOCKS)
  expect(targets.length).toBeGreaterThan(0)
  for (const sector of event.sectors ?? []) expect(SECTORS.map((s) => s.id)).toContain(sector)
  expect(event.durationDays).toBeGreaterThan(0)
  for (const effect of event.effects) {
    expect(isValidTarget(effect.on ?? targets[0], STOCKS)).toBe(true)
    for (const mult of [effect.volatilityMult, effect.revenueMult, effect.marginMult]) {
      expect(mult ?? 1).toBeGreaterThan(0)
    }
  }
})

test('stories go on with events that exist and fit the target', () => {
  for (const { id, reach, followUps = [] } of EVENTS) {
    const chances = followUps.reduce((sum, { chance }) => sum + chance, 0)
    expect(chances, id).toBeLessThanOrEqual(1 + 1e-9)
    for (const { eventId } of followUps) {
      expect(EVENTS.find((event) => event.id === eventId)?.reach, eventId).toBe(reach)
    }
  }
})

test('events push the price of every good up as much as down', () => {
  const net = new Map<string, number>()
  for (const { effects, timesPerYear } of EVENTS) {
    for (const [goodId, mult] of effects.flatMap((e) => Object.entries(e.goodPrices ?? {}))) {
      expect(GOODS_BY_ID.has(goodId), goodId).toBe(true)
      net.set(goodId, (net.get(goodId) ?? 0) + timesPerYear * Math.log(mult))
    }
  }
  for (const [goodId, push] of net) expect(push, goodId).toBeCloseTo(0)
})

test.each(STOCKS.map((def) => [def.ticker, def] as const))('news about %s cancels out', (_, def) => {
  const price = { net: 0, gross: 0 }
  const business = { net: 0, gross: 0 }
  const add = (sum: { net: number; gross: number }, value: number) => {
    sum.net += value
    sum.gross += Math.abs(value)
  }
  /** Adds an event and everything that may follow from it. */
  const follow = (event: GameEventDefinition, target: EventTarget, perYear: number) => {
    if (perYear < 1e-6) return
    for (const effect of event.effects) {
      if (!isHit(effect.on ?? target, def)) continue
      add(price, perYear * getPriceMove(effect, effect.on ?? target))
      add(business, perYear * Math.log((effect.revenueMult ?? 1) * (effect.marginMult ?? 1)))
    }
    for (const { eventId, chance } of event.followUps ?? []) {
      const next = EVENTS.find(({ id }) => id === eventId)
      if (next) follow(next, target, perYear * chance)
    }
  }
  for (const reach of ['market', 'sector', 'company']) {
    Object.assign(price, { net: 0, gross: 0 })
    Object.assign(business, { net: 0, gross: 0 })
    for (const event of EVENTS.filter((e) => e.reach === reach)) {
      const targets = getPossibleTargets(event, STOCKS)
      for (const target of targets) follow(event, target, event.timesPerYear / targets.length)
    }
    // Net news may be at most a small part of all news.
    expect(Math.abs(price.net), `${reach} price`).toBeLessThanOrEqual(price.gross * 0.03)
    expect(Math.abs(business.net), `${reach} business`).toBeLessThanOrEqual(business.gross * 0.03)
  }
})

/** They still need something that nobody else can do. Take one out here once it has it. */
const WITHOUT_SPECIAL: string[] = []

test('every type of employee has its own work', () => {
  // Everyone who can be hired has a skill tree, so that is the list of all types.
  expect(Object.keys(STAFF_TYPES).sort()).toEqual(Object.keys(SKILL_TREES).sort())
  const types = Object.keys(STAFF_TYPES)
  expect(types.filter((id) => getSpecialTasks(id).length === 0)).toEqual(WITHOUT_SPECIAL)
  for (const [id, { isSpecial }] of Object.entries(STAFF_TASKS)) {
    const owners = Object.values(STAFF_TYPES).filter(({ tasks }) => tasks.some((task) => task === id))
    expect(owners.length, id).toBeGreaterThan(0)
    if (isSpecial) expect(owners.length, id).toBe(1)
  }
})
