import { expect, test } from 'vitest'
import { MOST_OF_FLOAT, SCARCITY } from '../src/data/config'
import { setAccount } from '../src/engine/accounts'
import {
  buyAsset,
  closeOwnCompany,
  listOwnCompany,
  sellAsset,
  type ActionResult,
} from '../src/engine/actions'
import { getFactoryView } from '../src/engine/factoryView'
import { getDemand } from '../src/engine/growth'
import { getExpectedValue } from '../src/engine/investors'
import { getMarket } from '../src/engine/listings'
import { getPriceReasons } from '../src/engine/moves'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getAvailableShares, getFloat, getHeldShare, getSharesWithinReach } from '../src/engine/supply'
import type { GameState, StockDefinition } from '../src/types/game'
import { runDays, withCompany } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const withFirmCash = (state: GameState, cash: number) =>
  setAccount(state, { ...state.accounts.firm, cash })
const ID = 'own-0'
const get = (state: GameState): StockDefinition => {
  const def = getMarket(state).byId.get(ID)
  if (def?.kind !== 'stock') throw new Error('Not listed')
  return def
}
const demandOf = (state: GameState) => {
  const company = state.companies[ID]
  return company ? getDemand(state)(company, ID) : NaN
}
const priceOf = (state: GameState) => state.assets[ID]?.price ?? NaN

const listed = (share = 0.25) => withFirmCash(unwrap(listOwnCompany(withCompany(), share)), 1e9)

test('investors pay the company, and never the trading firm', () => {
  const before = withCompany()
  const after = unwrap(listOwnCompany(before, 0.25))
  const raised = (after.accounts[ID]?.cash ?? 0) - (before.accounts[ID]?.cash ?? 0)
  expect(raised).toBeCloseTo(getFloat(get(after)) * priceOf(after) * 0.93, 0)
  expect(after.accounts.firm).toEqual(before.accounts.firm)
  expect(getFactoryView(before)?.stock).toMatchObject({
    options: [{ share: 0.1 }, { share: 0.25, proceeds: expect.closeTo(raised, 0) }, { share: 0.45 }],
  })
  expect(listOwnCompany(after, 0.25).ok).toBe(false)
  expect(listOwnCompany(before, 0.9).ok).toBe(false)
  expect(listOwnCompany(withCompany(1_000_000), 0.25).ok).toBe(false)
})

test('nobody can buy more shares than there are', () => {
  const state = listed()
  const float = getFloat(get(state))
  expect(buyAsset(state, ID, float * 1.01).ok).toBe(false)
  const all = unwrap(buyAsset(state, ID, 'max'))
  expect(getAvailableShares(all, get(all))).toBeLessThan(1)
  expect(buyAsset(all, ID, 1).ok).toBe(false)
})

test('traders and rules stop at a part of a company, however rich the firm is', () => {
  const state = listed()
  const most = getFloat(get(state)) * MOST_OF_FLOAT
  expect(getSharesWithinReach(state, get(state))).toBeCloseTo(most, 0)
  const near = unwrap(buyAsset(state, ID, most * 0.9))
  expect(getSharesWithinReach(near, get(near))).toBeCloseTo(most * 0.1, 0)
  const over = unwrap(buyAsset(near, ID, most * 0.2))
  expect(getSharesWithinReach(over, get(over))).toBe(0)
})

test('buying lifts the price, and selling again takes it back without a gain', () => {
  const state = listed()
  const half = Math.floor(getFloat(get(state)) / 2)
  const held = unwrap(buyAsset(state, ID, half))
  expect(priceOf(held) / priceOf(state)).toBeCloseTo(Math.exp(SCARCITY / 2), 3)
  // Whoever looks at the price sees why it moved.
  const reason = { cause: 'orders', change: expect.closeTo(Math.expm1(SCARCITY / 2), 2) }
  expect(getPriceReasons(held, ID)).toContainEqual(expect.objectContaining(reason))
  expect(getPriceReasons(runDays(held, 1), ID).some(({ cause }) => cause === 'orders')).toBe(true)
  const back = unwrap(sellAsset(held, ID, 'max'))
  expect(getPriceReasons(back, ID).some(({ cause }) => cause === 'orders')).toBe(false)
  expect(priceOf(back)).toBeCloseTo(priceOf(state), 6)
  expect(back.accounts.firm.cash).toBeLessThan(state.accounts.firm.cash)

  // Splitting an order neither helps nor hurts.
  let split = state
  for (let i = 0; i < 10; i++) split = unwrap(buyAsset(split, ID, half / 10))
  expect(split.accounts.firm.cash).toBeCloseTo(held.accounts.firm.cash, 2)
})

test('a large company does not notice a small order', () => {
  const state = withFirmCash(createInitialState(4), 1e6)
  const after = unwrap(buyAsset(state, 'nova', 1_000))
  expect((after.assets.nova?.price ?? 0) / (state.assets.nova?.price ?? 1)).toBeCloseTo(1, 4)
})

test('held shares bring orders, and the price alone does not', () => {
  const state = listed()
  const held = unwrap(buyAsset(state, ID, 'max'))
  expect(demandOf(held)).toBeGreaterThan(demandOf(state) * 1.2)

  const asset = state.assets[ID]
  if (!asset) throw new Error(ID)
  const dear = { ...state, assets: { ...state.assets, [ID]: { ...asset, price: asset.price * 5 } } }
  expect(demandOf(dear)).toBe(demandOf(state))
})

test('stock and orders do not push each other up without end', { tags: 'slow', timeout: 60_000 }, () => {
  const start = listed()
  const held = unwrap(buyAsset(start, ID, 'max'))
  const quiet = runDays(start, 504)
  const loud = runDays(held, 504)
  const revenue = (state: GameState) => state.companies[ID]?.revenueAnnual ?? 0
  expect(revenue(loud)).toBeGreaterThan(revenue(quiet))
  // No more than what holding every share is worth.
  expect(revenue(loud)).toBeLessThan(revenue(quiet) * Math.exp(0.5) * 1.02)
  expect(getHeldShare(loud, get(loud))).toBeGreaterThan(0.99)
})

test('good results lift the stock', () => {
  const state = listed()
  const company = state.companies[ID]
  if (!company) throw new Error(ID)
  const better = { ...company, revenueAnnual: company.revenueAnnual * 1.5 }
  const grown = { ...state, companies: { ...state.companies, [ID]: better } }
  expect(getExpectedValue(grown, get(grown))).toBeGreaterThan(getExpectedValue(state, get(state)))
})

test('a listed company survives a save, and its shares end with it', () => {
  const state = unwrap(buyAsset(listed(), ID, 1_000))
  expect(migrateSave(JSON.parse(JSON.stringify(state)))).toEqual(state)
  const closed = unwrap(closeOwnCompany(state))
  expect(closed.accounts.firm.holdings[ID]).toBeUndefined()
  expect(closed.accounts.firm.cash).toBe(state.accounts.firm.cash)
})
