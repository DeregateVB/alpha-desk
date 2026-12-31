import { SAVE_VERSION } from '../src/engine/state'
import { afterEach, expect, test } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { CHRONICLE_LENGTH, CLOSE_LOOKS, COLD_TICKS, CROWDED_FROM, HOME_NEWS, MOST_BOUGHT_BACK, MOST_OF_FLOAT, OPTION_MOST_PAID, RUMOUR_TICKS, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { HOME_REGIONS } from '../src/data/homeRegions'
import { SECTORS } from '../src/data/sectors'
import { TRAITS } from '../src/data/traits'
import { MOST_TAGS, TAGS_BY_ID } from '../src/data/tags'
import { buyAsset } from '../src/engine/actions'
import { getCatalyst } from '../src/engine/catalysts'
import { getCompanyPage } from '../src/engine/companyPage'
import { getFairValue } from '../src/engine/company'
import { startEvent } from '../src/engine/events'
import { getStockGaps } from '../src/engine/founding'
import { getCompanyHome, getHomeEdge, getPersonHome } from '../src/engine/homes'
import { getGuidanceStress, guidanceForces } from '../src/engine/guidance'
import { getNextReport } from '../src/engine/investors'
import { record } from '../src/engine/journal'
import { buyBack, getMarket, issueShares } from '../src/engine/listings'
import { findHot, updateMarket } from '../src/engine/market'
import { getDealState, runMergers } from '../src/engine/mergers'
import { getModifiers } from '../src/engine/modifiers'
import { getCrowdDoubt, getPeerDoubt, getPeerScore, getPeerView } from '../src/engine/peers'
import { migrateSave } from '../src/engine/save'
import { runSpinOffs, spinOff, splitCompany } from '../src/engine/spinOffs'
import { createRolls } from '../src/engine/rng'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import { getFloat } from '../src/engine/supply'
import { setSwitchedOff } from '../src/engine/switches'
import { getSpilloverScope } from '../src/engine/tags'
import { getCapTier } from '../src/engine/tastes'
import { getTodaysList } from '../src/engine/watchlist'
import type { DeskPosition, GameState, Merger, StockDefinition } from '../src/types/game'
import { createPerson, runDays, withStaff } from './helpers'

const start = createInitialState(7)
const mods = getModifiers(start)
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))
const getStock = (state: GameState, id: string): StockDefinition => {
  const def = getMarket(state).byId.get(id)
  if (def?.kind !== 'stock') throw new Error(id)
  return def
}
const [first] = STOCKS
if (!first) throw new Error('No stocks')

const CHASER = TRAITS.find(({ leanings }) => (leanings?.comeback ?? 0) > 0)?.id ?? ''

afterEach(() => setSwitchedOff([]))

// The market ------------------------------------------------------------------------------

test('every industry has enough stocks, and every stock has known tags and a home', () => {
  expect(SECTORS.length).toBe(16)
  for (const { id } of SECTORS) expect(STOCKS.filter(({ sector }) => sector === id).length).toBeGreaterThanOrEqual(10)
  for (const def of STOCKS) {
    expect([def.id, def.company.productId, def.tags?.length ? 'tagged' : 'plain']).toEqual([def.id, def.company.productId, 'tagged'])
    expect(def.tags?.length ?? 0).toBeLessThanOrEqual(MOST_TAGS)
    for (const tag of def.tags ?? []) expect(TAGS_BY_ID.has(tag)).toBe(true)
    expect(HOME_REGIONS.map(({ id }) => id)).toContain(getCompanyHome(def).id)
  }
})

test('most companies are small, and few are the largest', () => {
  const tiers = STOCKS.map(({ id }) => getCapTier(start, id))
  const share = (tier: string) => tiers.filter((t) => t === tier).length / tiers.length
  expect(share('micro')).toBeCloseTo(0.6, 1)
  expect(share('mid')).toBeCloseTo(0.28, 1)
  expect(share('mega')).toBeCloseTo(0.12, 1)
  expect(getCapTier(start, getMarket(start).etfs[0]?.id ?? '')).toBeNull()
})

test('analysts hear news from home sooner, and news about more than one company as before', () => {
  const analyst = createPerson('analyst', 'ann', 60)
  const isLocal = (def: StockDefinition) => getCompanyHome(def).id === getPersonHome(analyst).id
  const [home, away] = [STOCKS.find(isLocal), STOCKS.find((def) => !isLocal(def))]
  expect(getHomeEdge(start, analyst, { reach: 'company', assetId: home?.id ?? '' })).toBe(HOME_NEWS.home)
  expect(getHomeEdge(start, analyst, { reach: 'company', assetId: away?.id ?? '' })).toBe(HOME_NEWS.away)
  expect(getHomeEdge(start, analyst, { reach: 'market' })).toBe(1)
})

// Prices ----------------------------------------------------------------------------------

test('only what somebody holds or studies gets a price in every step', () => {
  const bought = buyAsset(start, first.id, 1)
  if (!bought.ok) throw new Error(bought.error)
  expect(findHot(bought.state).has(first.id)).toBe(true)
  const off = { ...bought.state, tick: COLD_TICKS + 1 }
  const next = updateMarket(off, TICK_DT, mods)
  const other = STOCKS.find(({ id }) => !findHot(bought.state).has(id))?.id ?? ''
  expect(next.assets[first.id]?.price).not.toBe(off.assets[first.id]?.price)
  expect(next.assets[other]).toBe(off.assets[other])
  expect(updateMarket({ ...off, tick: COLD_TICKS * 2 }, TICK_DT, mods).assets[other]?.price).not.toBe(off.assets[other]?.price)
})

test('what somebody holds never changes the luck of the world', () => {
  const bought = buyAsset(start, first.id, 1)
  if (!bought.ok) throw new Error(bought.error)
  expect(updateMarket({ ...bought.state, tick: 7 }, TICK_DT, mods).rngState).toBe(updateMarket({ ...start, tick: 7 }, TICK_DT, mods).rngState)
})

// The desk --------------------------------------------------------------------------------

test('a stock that is cheap for what it earns looks better than its rivals', () => {
  const asset = start.assets[first.id]
  if (!asset) throw new Error('No price')
  const at = (mult: number) => ({ ...start, assets: { ...start.assets, [first.id]: { ...asset, price: asset.price * mult, history: [asset.price * mult] } } })
  expect(getPeerScore(at(0.5), first).sector).toBeGreaterThan(getPeerScore(at(2), first).sector)
  const all = STOCKS.map((def) => getPeerScore(start, def))
  for (const { sector, tag } of all) {
    expect(Math.abs(sector)).toBeLessThanOrEqual(1)
    expect(Math.abs(tag)).toBeLessThanOrEqual(1 + 1e-9)
  }
  expect(all.reduce((sum, { sector }) => sum + sector, 0)).toBeCloseTo(0, 5)
})

test('beginners compare less, and people with a field compare by tags', () => {
  const def = STOCKS.find((stock) => Math.abs(getPeerScore(start, stock).tag) > 0.3 && Math.abs(getPeerScore(start, stock).sector) > 0.3)
  if (!def) throw new Error('No stock')
  const view = (skill: number, scope: 'macro' | 'sector') => {
    const trader = createPerson('trader', 'tess', skill)
    return getPeerView(start, { ...trader, assignment: scope === 'macro' ? { scope } : { scope, sector: def.sector } }, def)
  }
  expect(Math.abs(view(10, 'macro'))).toBeLessThan(Math.abs(view(90, 'macro')))
  expect(Math.sign(view(99, 'sector'))).toBe(Math.sign(getPeerScore(start, def).tag))
  setSwitchedOff(['feature:peers'])
  expect(view(90, 'macro')).toBe(0)
})

test('whoever chases a loss does not listen to the comparison', () => {
  const def = STOCKS.find((stock) => getPeerScore(start, stock).sector < -0.3)
  if (!def) throw new Error('No stock')
  const trader = { ...createPerson('trader', 'tess', 80), assignment: { scope: 'macro' as const } }
  const stubborn = { ...trader, traits: [CHASER] }
  const burned = { ...start, memories: { tess: [{ assetId: def.id, gain: -0.4, strength: 1, tick: 0 }] } }
  expect(getPeerDoubt(burned, trader, def)).toBeGreaterThan(0)
  expect(getPeerDoubt(burned, stubborn, def)).toBeCloseTo(0)
  expect(getPeerDoubt(start, stubborn, def)).toBeGreaterThan(0)
})

test('a crowded stock raises doubts, more and more', () => {
  const holding = (share: number) => ({
    ...start,
    accounts: { ...start.accounts, firm: { ...start.accounts.firm, holdings: { [first.id]: { shares: share * getFloat(first), costBasis: 1 } } } },
  })
  expect(getCrowdDoubt(holding(CROWDED_FROM), first)).toBe(0)
  expect(getCrowdDoubt(holding(0.15), first)).toBeGreaterThan(0)
  expect(getCrowdDoubt(holding(MOST_OF_FLOAT), first)).toBeGreaterThan(getCrowdDoubt(holding(0.15), first))
})

test('a long list takes turns, and nothing on it is forgotten', () => {
  const trader = createPerson('trader', 'tess', 99)
  const list = getMarket(start).stocks
  const days = [0, 1, 2, 3, 4, 5].map((day) => getTodaysList({ ...start, tick: day * TICKS_PER_DAY }, trader, list))
  for (const day of days) expect(day.length).toBeLessThan(2 * CLOSE_LOOKS)
  expect(new Set(days.flat().map(({ id }) => id)).size).toBe(list.length)
})

test('how far a purchase is from home', () => {
  const [other] = STOCKS.filter(({ sector, tags }) => sector !== first.sector && tags?.some((tag) => first.tags?.includes(tag)))
  const stranger = STOCKS.find(({ sector, tags }) => sector !== first.sector && !tags?.some((tag) => first.tags?.includes(tag)))
  const [fund] = getMarket(start).etfs
  const own = { scope: 'ticker' as const, assetId: first.id }
  if (other) expect(getSpilloverScope(start, own, other)).toBe('tag')
  if (stranger) expect(getSpilloverScope(start, own, stranger)).toBe('market')
  if (fund) expect(getSpilloverScope(start, own, fund)).toBe('fund')
})

// Spin-offs -------------------------------------------------------------------------------

/** A company with two products, one of which is from an industry that has lost stocks. */
function withPlan() {
  const parent = STOCKS.find(({ company }) => company.productId === 'servers')
  if (!parent) throw new Error('Nobody makes servers')
  const lost = STOCKS.filter(({ sector, id }) => sector === 'Semiconductors' && id !== parent.id).slice(0, 3)
  const poorer = lost.reduce((state, { id }) => closeCompany(state, id), withStaff(7, createPerson('trader', 'tess', 60)))
  const company = poorer.companies[parent.id]
  const [line] = company?.lines ?? []
  if (!company || !line) throw new Error('No company')
  const second = { ...line, goodId: 'chip-tools', share: 0.3 }
  const state = { ...poorer, tick: TICKS_PER_DAY, companies: { ...poorer.companies, [parent.id]: { ...company, lines: [{ ...line, share: 0.7 }, second] } } }
  return { state, parentId: parent.id, line: second }
}

const getWorth = (state: GameState): number =>
  state.accounts.firm.cash + Object.entries(state.accounts.firm.holdings).reduce((sum, [id, { shares }]) => sum + shares * (state.assets[id]?.price ?? 0), 0)

test('a spin-off makes two companies out of one, and nobody gains or loses', () => {
  const { state, parentId, line } = withPlan()
  const bought = buyAsset(state, parentId, 100)
  if (!bought.ok) throw new Error(bought.error)
  const cost = bought.state.accounts.firm.holdings[parentId]?.costBasis ?? 0
  const position: DeskPosition = { traderId: 'tess', accountId: 'firm', assetId: parentId, shares: 100, costBasis: cost, costs: 1, openedTick: 0, research: null }
  const price = bought.state.assets[parentId]?.price ?? 0
  const contract = { id: 1, kind: 'call' as const, traderId: 'tess', accountId: 'firm' as const, assetId: parentId, strike: price, units: 10, premium: 5, costs: 0, swing: 0.3, growth: 0, openedTick: 0, endsTick: 2_000, research: null }
  const before: GameState = { ...bought.state, desk: { ...bought.state.desk, positions: [position] }, options: { contracts: [contract], nextId: 2, seller: { premiums: 0, payouts: 0 } } }
  const after = spinOff(before, { parentId, line, part: 0.3 }, 'spun-1', createRolls('test'))
  if (!after) throw new Error('No spin-off')

  expect(getMarket(after).stocks.length).toBe(getMarket(before).stocks.length + 1)
  expect(getWorth(after)).toBeCloseTo(getWorth(before), 4)
  const { holdings } = after.accounts.firm
  expect((holdings[parentId]?.costBasis ?? 0) + (holdings['spun-1']?.costBasis ?? 0)).toBeCloseTo(cost)
  expect(after.accounts.firm.cash).toBe(before.accounts.firm.cash)
  expect(after.desk.positions.map(({ assetId }) => assetId)).toEqual([parentId, 'spun-1'])
  expect(after.desk.positions.reduce((sum, { costBasis }) => sum + costBasis, 0)).toBeCloseTo(cost)
  // The call is worth the same: what it is about costs as much in all, and so does the price to reach.
  const [call] = after.options?.contracts ?? []
  expect((call?.units ?? 0) * (call?.strike ?? 0)).toBeCloseTo(10 * price)
  expect((call?.strike ?? 0) / (after.assets[parentId]?.price ?? 1)).toBeCloseTo(1)

  for (const { id } of getMarket(after).etfs) expect(after.assets[id]?.price).toBeCloseTo(before.assets[id]?.price ?? 0, 4)
  const sales = (s: GameState) => (s.companies[parentId]?.revenueAnnual ?? 0) + (s.companies['spun-1']?.revenueAnnual ?? 0)
  expect(sales(after)).toBeCloseTo(sales(before), 0)
  expect(after.companies[parentId]?.chronicle?.[0]?.kind).toBe('spunOff')
  expect(reload(after)).toEqual(after)
})

test('the parts of a company add up to the whole', () => {
  const { state, parentId, line } = withPlan()
  const company = state.companies[parentId]
  if (!company) throw new Error('No company')
  const { parent, child } = splitCompany(company, { line, part: 0.3 })
  expect(parent.lines.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1)
  expect(parent.revenueAnnual + child.revenueAnnual).toBeCloseTo(company.revenueAnnual)
  expect(parent.demandAnnual + child.demandAnnual).toBeCloseTo(company.demandAnnual)
})

test('there are never more stocks than at the start, and none is split off while all are there', () => {
  let full = start
  for (let day = 1; day <= 3_000; day++) full = runSpinOffs({ ...full, tick: day * TICKS_PER_DAY }, TICK_DT, mods)
  expect(getMarket(full).stocks.length).toBe(STOCKS.length)
  let { state } = withPlan()
  for (let day = 1; day <= 10_000; day++) state = runSpinOffs({ ...state, tick: day * TICKS_PER_DAY }, TICK_DT, mods)
  expect(getMarket(state).stocks.length).toBeGreaterThan(STOCKS.length - 3)
  expect(getMarket(state).stocks.length).toBeLessThanOrEqual(STOCKS.length)
  expect(Math.min(...getStockGaps(state).values())).toBeGreaterThan(-0.3)
})

// History ---------------------------------------------------------------------------------

test('a company remembers only its last turning points, and a broken entry is dropped', () => {
  const tell = (state: GameState, label: string) => record(state, { kind: 'leaderChanged', subjectId: first.id, label, targetId: first.id })
  const told = ['1', '2', '3', '4', '5', '6'].reduce(tell, start)
  expect(told.companies[first.id]?.chronicle?.map(({ label }) => label)).toEqual(['6', '5', '4', '3'].slice(0, CHRONICLE_LENGTH))
  expect(reload(told)?.companies[first.id]?.chronicle).toEqual(told.companies[first.id]?.chronicle)
  expect(getCompanyPage(told, first.id)?.chronicle.length).toBe(CHRONICLE_LENGTH)
  const company = told.companies[first.id]
  const broken = { ...told, companies: { ...told.companies, [first.id]: { ...company, chronicle: ['?', { kind: 1 }] } } }
  expect(migrateSave(JSON.parse(JSON.stringify(broken)))?.companies[first.id]?.chronicle).toBeUndefined()
})

test('calls and puts of the firm end when their stock closes', () => {
  const contract = { id: 1, kind: 'put' as const, traderId: 'tess', accountId: 'firm' as const, assetId: first.id, strike: 50, units: 10, premium: 5, costs: 0, swing: 0.3, growth: 0, openedTick: 0, endsTick: 9_999, research: null }
  const state: GameState = { ...start, options: { contracts: [contract], nextId: 2, seller: { premiums: 0, payouts: 0 } } }
  const after = closeCompany(state, first.id)
  expect(after.options?.contracts).toEqual([])
  // The shares are worth nothing, so a put pays the most that the seller ever pays.
  expect(after.accounts.firm.cash).toBeCloseTo(state.accounts.firm.cash + 500 * OPTION_MOST_PAID)
})

// What gives a price a reason to move -------------------------------------------------------

test('a buyback retires shares, and each of the others is worth more', () => {
  const after = buyBack(start, first.id, 0.02)
  const def = getStock(after, first.id)
  expect(getFloat(def)).toBeCloseTo(getFloat(first) * 0.98, 0)
  expect(getFairValue(after, def)).toBeCloseTo(getFairValue(start, first) / 0.98)
  let state = start
  for (let i = 0; i < 200; i++) state = buyBack(state, first.id, 0.02)
  expect(state.listings.boughtBack?.[first.id]).toBeLessThanOrEqual(MOST_BOUGHT_BACK)
  expect(issueShares(state).listings.boughtBack?.[first.id]).toBeLessThan(state.listings.boughtBack?.[first.id] ?? 0)
  expect(reload(after)?.listings).toEqual(after.listings)
  const news = startEvent(start, 'share-buyback', { reach: 'company', assetId: first.id })
  expect(news.listings.boughtBack?.[first.id]).toBeCloseTo(0.02)
  expect(getCatalyst(news, first.id)).toBe('buyback')
})

test('a company with customers who leave expects less, and that makes its traders tired', () => {
  const company = start.companies[first.id]
  if (!company) throw new Error('No company')
  const withDemand = (mult: number) => ({ ...start, companies: { ...start.companies, [first.id]: { ...company, demandAnnual: company.revenueAnnual * mult } } })
  expect(getNextReport(withDemand(0.7), first).guidance).toBeLessThan(0)
  expect(getNextReport(withDemand(1.3), first).guidance).toBeGreaterThan(0)
  const report = { ...getNextReport(start, first), catalystKind: 'guidanceCut' as const, guidance: -0.05, guidanceDelta: -0.05, surpriseBps: -300 }
  const position: DeskPosition = { traderId: 'tess', accountId: 'firm', assetId: first.id, shares: 1, costBasis: 1, costs: 0, openedTick: 0, research: null }
  const shaken = { ...start, reports: { [first.id]: report }, desk: { ...start.desk, positions: [position] } }
  expect(guidanceForces(shaken)(first)[0]?.volatilityMult).toBeGreaterThan(1)
  expect(getGuidanceStress(shaken, 'tess')).toBeGreaterThan(1)
  expect(getGuidanceStress(shaken, 'tom')).toBe(1)
  expect(getGuidanceStress({ ...shaken, tick: 10_000 }, 'tess')).toBe(1)
  expect(reload(shaken)?.reports[first.id]).toEqual(report)
})

test('people talk about a deal first, and it turns out true or not', () => {
  const base = { ...start, tick: TICKS_PER_DAY }
  let [real, wrong] = [0, 0]
  const [buyer, target] = [...STOCKS].filter(({ sector }) => sector === first.sector).sort((a, b) => b.company.sharesOutstanding * b.price - a.company.sharesOutstanding * a.price)
  if (!buyer || !target) throw new Error('No pair')
  const rumour: Merger = { reasonId: 'rival', buyerId: buyer.id, targetId: target.id, pay: 'cash', amount: 100, isRumour: true, closesTick: TICKS_PER_DAY + RUMOUR_TICKS }
  const talked = { ...base, mergers: [rumour] }
  expect(getDealState(talked, target.id)).toBe('rumor')
  expect(getDealState(base, target.id)).toBe('none')
  expect(getCompanyPage(talked, target.id)?.merger?.isRumour).toBe(true)
  expect(reload(talked)?.mergers).toEqual([rumour])
  for (let seed = 1; seed <= 200; seed++) {
    const after = runMergers({ ...talked, seed, tick: rumour.closesTick }, TICK_DT, mods)
    const deal = after.mergers.find(({ targetId }) => targetId === target.id)
    if (deal && !deal.isRumour) real++
    else wrong++
  }
  expect(real / (real + wrong)).toBeGreaterThan(0.6)
  expect(real / (real + wrong)).toBeLessThan(0.8)
})

test('an older save without any of this loads, plays on and keeps its version', { tags: 'slow' }, () => {
  const played = runDays(withStaff(5, createPerson('trader', 'tess', 60)), 40)
  const { boughtBack: _b, ...listings } = played.listings
  const reports = Object.fromEntries(
    Object.entries(played.reports).map(([id, { guidance: _g, guidanceDelta: _d, surpriseBps: _s, catalystKind: _c, ...report }]) => [id, report]),
  )
  const companies = Object.fromEntries(Object.entries(played.companies).map(([id, { chronicle: _h, ...company }]) => [id, company]))
  const old = reload({ ...played, listings, reports, companies })
  if (!old) throw new Error('No save')
  expect(old.saveVersion).toBe(SAVE_VERSION)
  expect(old.reports).toEqual(reports)
  expect(runDays(old, 20).tick).toBe(played.tick + 20 * TICKS_PER_DAY)
})
