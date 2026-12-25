import { expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { BANKRUPTCY_LOSS_DAYS, IPO_SHARE_PRICE } from '../src/data/config'
import { SECTORS } from '../src/data/sectors'
import { STAFF_CANDIDATES } from '../src/data/staff'
import {
  addAutomationRule,
  assignStaff,
  buyAsset,
  sellAsset,
  toggleAutomationRule,
  updateAutomationRule,
  type ActionResult,
} from '../src/engine/actions'
import { createCompany, getFairValue } from '../src/engine/company'
import { startEvent } from '../src/engine/events'
import { getAssetLabel, getMarket } from '../src/engine/listings'
import { getActiveNews, getPastNews } from '../src/engine/news'
import { PLAYER_ID } from '../src/engine/ownership'
import { migrateSave } from '../src/engine/save'
import {
  getAutomationTabView,
  getMarketRows,
  getStaffTabView,
  MARKET_SORTS,
  matchesSearch,
} from '../src/engine/selectors'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { closeCompany, delist, goPublic } from '../src/engine/stockMarket'
import type { CompanyState, GameState, StockDefinition } from '../src/types/game'
import { runDays, withAccount } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const reload = (state: unknown) => migrateSave(JSON.parse(JSON.stringify(state)))
const priceOf = (state: GameState, id: string) => state.assets[id]?.price ?? 0

const young: CompanyState = createCompany('Volta Motors', {
  productId: 'machines',
  revenueAnnual: 300_000_000,
  netMargin: 0.1,
})
const withCompany = (state: GameState, company = young, id = 'volta'): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: company },
})

/** Trader Tess works for the firm and covers only NOVA. */
function withTrader(state: GameState): GameState {
  const candidate = STAFF_CANDIDATES.find((c) => c.role === 'trader')
  if (!candidate) throw new Error('No trader')
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, 60]))
  const tess = createStaffMember({ ...candidate, id: 'tess', name: 'Tess', skills, salaryPerMinute: 0 })
  return unwrap(assignStaff({ ...state, staff: [tess] }, 'tess', { scope: 'ticker', assetId: 'nova' }))
}

/** A game where the player, a trader, a rule, a fund and an event all depend on NOVA. */
function entangle(): GameState {
  let state = withTrader(withAccount(createInitialState(10), 'second', 20_000))
  for (let day = 0; day < 500 && state.desk.positions.length === 0; day++) state = runDays(state, 1)
  if (state.desk.positions.length === 0) throw new Error('Tess bought nothing')
  state = unwrap(buyAsset(state, 'nova', 5))
  state = unwrap(buyAsset(state, 'nova', 10, 'second'))
  state = unwrap(addAutomationRule(state, 'buy-the-dip'))
  state = unwrap(updateAutomationRule(state, 'rule-1', { target: { scope: 'ticker', assetId: 'nova' } }))
  state = unwrap(toggleAutomationRule(state, 'rule-1'))
  return startEvent(state, 'strong-earnings', { reach: 'company', assetId: 'nova' })
}

test('a company goes public and trades like any other stock', () => {
  const start = withCompany(createInitialState(1))
  const listed = unwrap(goPublic(start, 'volta'))
  const def = getMarket(listed).byId.get('volta') as StockDefinition
  expect(def).toMatchObject({ ticker: 'VOLT', sector: 'Industrials', spriteId: 'sector-Industrials' })
  expect(priceOf(listed, 'volta')).toBe(IPO_SHARE_PRICE)
  // It starts at what it is worth, so nobody gains from the listing itself.
  expect(getFairValue(listed, def)).toBeCloseTo(IPO_SHARE_PRICE)
  expect(listed.accounts).toEqual(start.accounts)

  const held = runDays(unwrap(buyAsset(listed, 'volta', 20)), 100)
  expect(priceOf(held, 'volta')).not.toBe(IPO_SHARE_PRICE)
  expect(getMarketRows(held).find((row) => row.def.id === 'volta')?.shares).toBe(20)
  expect(getPastNews(listed)[0]).toMatchObject({ targetName: 'Volta Motors', tone: 'up' })
  expect(reload(held)).toEqual(held)
  expect(sellAsset(held, 'volta', 'max').ok).toBe(true)
})

test('only a healthy company that is not listed yet can go public', () => {
  const start = createInitialState(1)
  expect(goPublic(start, 'nobody').ok).toBe(false)
  expect(goPublic(start, 'nova').ok).toBe(false)
  expect(goPublic(withCompany(start, { ...young, netMargin: -0.1 }), 'volta').ok).toBe(false)
  expect(goPublic(withCompany(start, { ...young, lines: [] }), 'volta').ok).toBe(false)
  // An id that a fund already has would mix the two up.
  expect(goPublic(withCompany(start, young, 'adx'), 'adx').ok).toBe(false)
})

test('two companies with the same name get different tickers', () => {
  const start = withCompany(withCompany(createInitialState(1)), young, 'volta-2')
  const state = unwrap(goPublic(unwrap(goPublic(start, 'volta')), 'volta-2'))
  const tickers = getMarket(state).assets.map((def) => def.ticker)
  expect(new Set(tickers).size).toBe(tickers.length)
})

test('a bankruptcy costs every holder exactly their shares', () => {
  const before = entangle()
  const after = closeCompany(before, 'nova')
  for (const id of ['firm', 'second']) {
    const [old, now] = [before.accounts[id], after.accounts[id]]
    const accrued = old?.accruedDividends.nova ?? 0
    expect(now?.cash).toBeCloseTo((old?.cash ?? 0) + accrued)
    expect(now?.holdings).not.toHaveProperty('nova')
    expect(now?.accruedDividends).not.toHaveProperty('nova')
    expect(now?.stats.realizedPnl).toBeCloseTo(
      (old?.stats.realizedPnl ?? 0) - (old?.holdings.nova?.costBasis ?? 0),
    )
  }

  // The trader's loss counts for them, and they move on to the sector.
  const [position] = before.desk.positions
  expect(after.desk.positions).toEqual([])
  expect(after.desk.trades[0]).toMatchObject({ assetId: 'nova', total: 0, profit: -(position?.costBasis ?? 0) })
  const getNet = (state: GameState) =>
    (state.staff[0]?.record.grossAlpha ?? 0) - (state.staff[0]?.record.tradingCosts ?? 0)
  expect(getNet(after) - getNet(before)).toBeCloseTo(-(position?.costBasis ?? 0))
  expect(after.staff[0]?.assignment).toEqual({ scope: 'sector', sector: 'Technology' })

  expect(after.automation.rules[0]).toMatchObject({
    enabled: false,
    target: { scope: 'sector', sector: 'Technology' },
  })
  expect(getActiveNews(after).some((news) => news.targetName === 'Novacore Systems')).toBe(false)
  expect(after.companies).not.toHaveProperty('nova')
  expect(getMarket(after).byId.has('nova')).toBe(false)
  expect(buyAsset(after, 'nova', 1).ok).toBe(false)

  // Old logs and news keep the name.
  expect(getPastNews(after)[0]).toMatchObject({ targetName: 'Novacore Systems', title: 'Bankrupt' })
  expect(getStaffTabView(after).trades[0]).toMatchObject({ ticker: 'NOVA', reason: 'Left the stock market' })
  const targets = getAutomationTabView(after).targetOptions.buy.flatMap(({ options }) => options.map(({ key }) => key))
  expect(targets).not.toContain('ticker:nova')
  expect(targets).toContain('ticker:helio')
})

test('a payout reaches everyone, and the company goes on without a stock', () => {
  const before = entangle()
  const after = delist(before, 'nova', 150)
  for (const id of ['firm', 'second']) {
    const [old, now] = [before.accounts[id], after.accounts[id]]
    const paid = (old?.holdings.nova?.shares ?? 0) * 150 + (old?.accruedDividends.nova ?? 0)
    expect((now?.cash ?? 0) - (old?.cash ?? 0)).toBeCloseTo(paid)
  }
  expect(after.companies.nova).toEqual(before.companies.nova)
  expect(reload(after)).toEqual(after)

  // It can come back later, under a new ticker.
  const again = unwrap(goPublic(after, 'nova'))
  expect(getMarket(again).stocks.filter(({ id }) => id === 'nova')).toHaveLength(1)
  expect(getAssetLabel(again, 'nova').ticker).not.toBe('NOVA')
  const later = runDays(again, 5)
  expect(reload(later)).toEqual(later)
})

test('a fund loses what its shares lost, and finds a replacement', () => {
  const start = runDays(createInitialState(9), 40)
  const nova = STOCKS.find(({ id }) => id === 'nova')
  const novaPart = 0.5 * (priceOf(start, 'nova') / (nova?.basePrice ?? 1)) * 100
  const nextTick = (state: GameState) => runDays(state, 1)
  // Prices of the others move the same in both games, apart from the new one.
  const getLevel = (state: GameState) =>
    getMarket(state).etfs.find(({ id }) => id === 'adx')?.constituents.reduce(
      (sum, { assetId, weight }) =>
        sum + (weight * priceOf(state, assetId) * 100) / (getMarket(state).byId.get(assetId)?.basePrice ?? 1),
      0,
    ) ?? 0

  const bankrupt = closeCompany(start, 'nova')
  expect(getLevel(bankrupt)).toBeCloseTo(priceOf(start, 'adx') - novaPart)
  const paidOut = delist(start, 'nova', priceOf(start, 'nova'))
  expect(getLevel(paidOut)).toBeCloseTo(priceOf(start, 'adx'))

  const fund = getMarket(bankrupt).etfs.find(({ id }) => id === 'adx')
  expect(fund?.constituents.map(({ assetId }) => assetId)).toEqual(['helio', 'mercy', 'kern'])
  const later = nextTick(paidOut)
  expect(Math.abs(priceOf(later, 'adx') / priceOf(start, 'adx') - 1)).toBeLessThan(0.1)
  expect(priceOf(bankrupt, 'adx')).toBeCloseTo(getLevel(bankrupt))
  expect(priceOf(nextTick(bankrupt), 'adxi')).toBeGreaterThan(priceOf(start, 'adxi'))
  expect(reload(later)).toEqual(later)
})

test('a company closes after a long time of losses, and the player\'s own never does', { tags: 'slow' }, () => {
  const failing = { ...young, netMargin: -0.2 }
  let state = withCompany(createInitialState(3), failing, 'bad')
  state = withCompany(state, { ...failing, ownerId: PLAYER_ID }, 'mine')
  state = withCompany(state, { ...young, ownerId: 'bad' }, 'child')
  state = runDays(state, BANKRUPTCY_LOSS_DAYS - 2)
  expect(state.companies.bad?.lossDays).toBeGreaterThan(200)
  state = runDays(state, 3)
  expect(state.companies).not.toHaveProperty('bad')
  expect(state.companies.child?.ownerId).toBeNull()
  expect(state.companies.mine).toBeDefined()
})

test('the game goes on when many stocks are gone, and even without any', () => {
  let state = withTrader(createInitialState(4))
  for (const { id } of STOCKS.slice(0, 40)) state = runDays(closeCompany(state, id), 1)
  // Companies that went public meanwhile come on top.
  const left = getMarket(state).stocks.filter((def) => STOCKS.some(({ id }) => id === def.id))
  expect(left).toHaveLength(STOCKS.length - 40)
  expect(reload(state)).toEqual(state)
  for (const { id } of STOCKS) state = closeCompany(state, id)
  state = runDays(state, 30)
  for (const { price } of Object.values(state.assets)) expect(Number.isFinite(price)).toBe(true)
  expect(Number.isFinite(state.accounts.firm.cash)).toBe(true)
  expect(reload(state)).toEqual(state)
})

test('broken listings in a save are dropped without hurting the rest', () => {
  const start = createInitialState(1)
  const listed = unwrap(goPublic(withCompany(start), 'volta'))
  const [listing] = listed.listings.added
  const state = reload({
    ...listed,
    listings: {
      added: [listing, listing, { ...listing, id: 'nova' }, { ...listing, id: 'x', basePrice: -1 }, 7],
      removed: { helio: null },
      funds: { adx: [{ assetId: 'helio', weight: 1 }], gone: [], adxi: 'x' },
    },
  })
  expect(state?.listings).toEqual({
    added: [listing],
    removed: { helio: { ticker: 'helio', name: 'helio' } },
    funds: {},
  })
  const { listings: _none, ...old } = start
  expect(reload(old)).toEqual(start)
})

test('every sector has a wide choice of stocks', () => {
  for (const { id } of SECTORS) {
    expect(STOCKS.filter(({ sector }) => sector === id).length, id).toBeGreaterThanOrEqual(12)
  }
})

test('the market list can be searched and put in any order', () => {
  const rows = getMarketRows(createInitialState(1))
  expect(rows.filter((row) => matchesSearch(row, ' kernel')).map(({ def }) => def.id)).toEqual(['kern'])
  for (const { id, compare } of MARKET_SORTS) {
    const sorted = [...rows].sort(compare)
    sorted.slice(1).forEach((row, i) => expect(compare(sorted[i]!, row), id).toBeLessThanOrEqual(0))
  }
})

test('stocks that an update adds bring their own buyers', () => {
  const state = runDays(createInitialState(2), 2)
  const { slat: _new, ...companies } = state.companies
  const before = state.goods.laptops?.buyers?.annual ?? 0
  const loaded = migrateSave(JSON.parse(JSON.stringify({ ...state, companies })))
  expect(loaded?.goods.laptops?.buyers?.annual).toBeGreaterThan(before)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.goods.laptops?.buyers?.annual).toBe(before)
})
