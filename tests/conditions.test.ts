import { expect, test } from 'vitest'
import { INDUSTRIES } from '../src/data/industries'
import { SITE_UPGRADES } from '../src/data/siteUpgrades'
import { buyLines, buySiteUpgrade, removeSiteUpgrade } from '../src/engine/actions'
import { getCleanersNeeded, getMoodReasons, getQuitRate, settleConditions, updateConditions } from '../src/engine/conditions'
import { getFactoryCosts, getLeadership, getLineOutput, getMainCompany, getSiteSlots } from '../src/engine/factory'
import { migrateSave } from '../src/engine/save'
import { countWorkers, createWorkers, loseWorkers } from '../src/engine/workforce'
import type { FactoryState, GameState } from '../src/types/game'
import { createTestFactory, unwrap } from '../balance/setups'
import { runDays } from './helpers'

const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
const start = (change: Partial<FactoryState> = {}, lines = 4, cash = 5_000_000): GameState => {
  const state = createTestFactory(5, { industryId: 'food', lines, tierId: 'workshop', managerId: 'manager-raul', budget: 0 })
  const { id, company, factory } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error('No account')
  return {
    ...state,
    accounts: { ...state.accounts, [id]: { ...account, cash } },
    companies: { ...state.companies, [id]: { ...company, factory: { ...factory, ...change } } },
  }
}

test('every upgrade has a price and does something', () => {
  for (const { id, costShare, areaShare, effects } of SITE_UPGRADES) {
    expect(costShare, id).toBeGreaterThan(0)
    expect(Object.keys(effects).length + Math.abs(areaShare), id).toBeGreaterThan(0)
  }
  for (const { id, dirtLoss } of INDUSTRIES) {
    expect(dirtLoss, id).toBeGreaterThan(0)
    expect(dirtLoss, id).toBeLessThan(1)
  }
})

test('dirt costs output and upkeep, and cleaners cost a wage', () => {
  const clean = main(start()).factory
  const dirty = main(start({ cleanliness: 0 })).factory
  expect(getLineOutput(dirty)).toBeLessThan(getLineOutput(clean))
  expect(getFactoryCosts(dirty).lines).toBeGreaterThan(getFactoryCosts(clean).lines)
  expect(getFactoryCosts(main(start({ cleaners: 3 })).factory).cleaners).toBeGreaterThan(0)
  expect(getCleanersNeeded({ ...clean, pace: 1.5 })).toBeGreaterThan(getCleanersNeeded(clean))
})

test('cleaners are hired without the player', () => {
  const { factory } = main(runDays(start(), 80))
  expect(factory.cleaners).toBeGreaterThan(0)
  expect(factory.cleaners).toBeLessThanOrEqual(3)
  expect(factory.cleanliness).toBeGreaterThan(0.6)
})

test('a good mood gets more done and keeps people', () => {
  const [sad, happy] = [main(start({ mood: 0 })), main(start({ mood: 1 }))]
  expect(getLeadership(happy.company)).toBeGreaterThan(getLeadership(sad.company))
  expect(getQuitRate(happy.factory)).toBeLessThan(getQuitRate(sad.factory))
  const quitAt = (count: number) =>
    updateConditions({ ...sad.company, workers: createWorkers(count) })
  expect(countWorkers(quitAt(2_000).workers ?? {})).toBeLessThan(2_000)
  // In a small team it takes a while until the first one is gone.
  expect(quitAt(20).workers).toEqual(createWorkers(20))
  expect(quitAt(20).factory?.leaving).toBeGreaterThan(0)
  expect(loseWorkers({ helper: 2, trained: 5 }, 4)).toEqual({ helper: 1, trained: 2 })
  expect(loseWorkers({ helper: 1 }, 4)).toEqual({ helper: 0 })
})

test('fast lines and too few people spoil the mood', () => {
  const reasonsOf = (state: GameState) =>
    Object.fromEntries(getMoodReasons(main(state).company, main(state).factory).map(({ label, change }) => [label, change]))
  expect(reasonsOf(start({ pace: 1.5 }))['Fast lines']).toBeLessThan(0)
  expect(reasonsOf(start())['Too few people']).toBeLessThan(0)
  const settledMood = (pace: number) => {
    const { company } = main(start({ pace, cleaners: 5 }))
    return settleConditions({ ...company, workers: createWorkers(500) }).factory?.mood ?? NaN
  }
  expect(settledMood(1.5)).toBeLessThan(settledMood(1))
})

test('an upgrade takes space, and lines can be in its way', () => {
  const siteId = 1
  const state = start()
  const siteOf = (from: GameState) => {
    const [site] = main(from).factory.sites
    if (!site) throw new Error('No site')
    return site
  }
  const slotsOf = (from: GameState) => getSiteSlots(main(from).factory, siteOf(from))
  const larger = unwrap(buySiteUpgrade(state, siteId, 'second-floor'))
  expect(slotsOf(larger)).toBeGreaterThan(slotsOf(state))
  expect(buySiteUpgrade(larger, siteId, 'second-floor').ok).toBe(false)
  const full = unwrap(buyLines(larger, siteId, 'max'))
  expect(removeSiteUpgrade(full, siteId, 'second-floor').ok).toBe(false)
  expect(buySiteUpgrade(unwrap(buyLines(state, siteId, 'max')), siteId, 'canteen').ok).toBe(false)
  expect(main(unwrap(removeSiteUpgrade(larger, siteId, 'second-floor'))).factory).toEqual(main(state).factory)
  expect(buySiteUpgrade(start({}, 4, 0), siteId, 'canteen').ok).toBe(false)
  const nicer = unwrap(buySiteUpgrade(state, siteId, 'canteen'))
  expect(getFactoryCosts(main(nicer).factory).sites).toBeGreaterThan(getFactoryCosts(main(state).factory).sites)
})

test('conditions survive a save, and an older save starts as normal', () => {
  const state = runDays(unwrap(buySiteUpgrade(start(), 1, 'air-and-light')), 30)
  const copy = JSON.parse(JSON.stringify(state))
  expect(migrateSave(copy)).toEqual(state)
  const { factory } = copy.companies[main(state).id]
  for (const key of ['mood', 'cleanliness', 'cleaners', 'leaving']) delete factory[key]
  factory.sites[0].upgrades = ['no-such-upgrade']
  const loaded = migrateSave(copy)
  if (!loaded) throw new Error('No save')
  expect(main(loaded).factory).toMatchObject({ mood: 0.5, cleanliness: 1, cleaners: 0 })
  expect(main(loaded).factory.sites[0]?.upgrades).toEqual([])
})
