import { afterEach, expect, test } from 'vitest'
import { BANKRUPTCY_LOSS_DAYS, TICK_DT, TICKS_PER_DAY, TRADE_LARGEST_CUSTOMER } from '../src/data/config'
import { getResults } from '../src/engine/company'
import { getCompanyPage } from '../src/engine/companyPage'
import { getExpectedValue } from '../src/engine/investors'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { SIGNALS } from '../src/engine/signals'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import { setSwitchedOff } from '../src/engine/switches'
import { runTrade } from '../src/engine/trade'
import { getSales, getTradeResults, inheritContracts, TRANSPORT } from '../src/engine/tradeContracts'
import type { CompanyState, GameState, TradeContract } from '../src/types/game'

afterEach(() => setSwitchedOff())

const fresh = createInitialState(3)
const mods = getModifiers(fresh)

/** Only the stage of the contracts, so that nothing else moves the companies. */
function trade(state: GameState, days: number, keep: (state: GameState) => GameState = (s) => s): GameState {
  for (let day = 0; day < days; day++) state = runTrade(keep({ ...state, tick: state.tick + TICKS_PER_DAY }), TICK_DT, mods)
  return state
}

const change = (state: GameState, id: string, part: Partial<CompanyState>): GameState => {
  const company = state.companies[id]
  if (!company) throw new Error(id)
  return { ...state, companies: { ...state.companies, [id]: { ...company, ...part } } }
}
const getStock = (state: GameState, id: string) => {
  const def = getMarket(state).byId.get(id)
  if (def?.kind !== 'stock') throw new Error(id)
  return def
}
const share = (state: GameState, { supplierId, volumeAnnual }: TradeContract) =>
  volumeAnnual / (state.companies[supplierId]?.revenueAnnual ?? Infinity)

const signed = trade(fresh, 5)
/** The contract that matters most to its supplier. */
const largest = signed.trade.reduce((a, b) => (share(signed, b) > share(signed, a) ? b : a))
const overwhelmed = (state: GameState) => change(state, largest.supplierId, { strain: 1 })

test('listed companies sign contracts with those who make what they need', () => {
  expect(signed.trade.length).toBeGreaterThan(getMarket(signed).stocks.length)
  for (const { supplierId, customerId, goodId, volumeAnnual } of signed.trade) {
    expect(supplierId).not.toBe(customerId)
    const supplier = signed.companies[supplierId]
    if (!supplier) throw new Error(supplierId)
    expect(volumeAnnual).toBeLessThanOrEqual(TRADE_LARGEST_CUSTOMER * getSales(supplier, goodId) * 1.001)
  }
  // Signing writes down who buys from whom. It creates no sales.
  for (const [id, { revenueAnnual, demandAnnual }] of Object.entries(fresh.companies)) {
    expect(signed.companies[id]).toMatchObject({ revenueAnnual, demandAnnual })
  }
})

test('a supplier in trouble delivers late, and that costs both sides', () => {
  const late = trade(signed, 40, overwhelmed)
  const contract = late.trade.find(({ customerId, goodId }) => customerId === largest.customerId && goodId === largest.goodId)
  expect(contract?.delivered).toBeLessThan(0.8)
  for (const id of [largest.supplierId, largest.customerId]) {
    const [before, after] = [signed, late].map((state) => state.companies[id]?.trade?.lateAnnual ?? 0)
    expect(after).toBeGreaterThan(before ?? 0)
  }
})

test('a broken contract takes sales and value from the supplier, and the news says why', () => {
  let state = signed
  for (let day = 0; day < 400 && !state.journal.some(({ kind }) => kind === 'contractLost'); day++) state = trade(state, 1, overwhelmed)
  const news = state.journal.find(({ kind, targetId }) => kind === 'contractLost' && targetId === largest.supplierId)
  expect(news?.label).toContain('it grew faster than its team can handle')
  const def = getStock(state, largest.supplierId)
  const [before, after] = [signed, state].map((s) => s.companies[def.id]?.revenueAnnual ?? 0)
  expect(after).toBeLessThan(before ?? 0)
  expect(getExpectedValue(state, def)).toBeLessThan(getExpectedValue(signed, def))
  // The customer finds somebody else, who gets the orders.
  const later = trade(state, 80, overwhelmed)
  const next = later.trade.find(({ customerId, goodId }) => customerId === largest.customerId && goodId === largest.goodId)
  expect(next?.isBroken).toBeUndefined()
  expect(next?.supplierId).not.toBe(largest.supplierId)
})

test('trouble moves along the chain and gets weaker', () => {
  const carrier = signed.trade.find(
    ({ goodId, customerId }) => goodId === TRANSPORT && signed.trade.some(({ supplierId }) => supplierId === customerId),
  )
  if (!carrier) throw new Error('No carrier')
  const next = signed.trade.find(({ supplierId }) => supplierId === carrier.customerId)
  if (!next) throw new Error('No chain')
  const failing = trade(signed, 60, (state) => change(state, carrier.supplierId, { lossDays: BANKRUPTCY_LOSS_DAYS - 1 }))
  const usual = trade(signed, 60)
  const lost = ({ customerId, supplierId, goodId }: TradeContract) => {
    const [a, b] = [usual, failing].map(
      ({ trade: list }) =>
        list.find((c) => c.customerId === customerId && c.supplierId === supplierId && c.goodId === goodId)?.delivered ?? 1,
    )
    return (a ?? 1) - (b ?? 1)
  }
  expect(lost(next)).toBeGreaterThan(0.01)
  expect(lost(next)).toBeLessThan(lost(carrier) / 2)
})

test('a trader can see a broken contract coming, but only while it is still to come', () => {
  const signal = SIGNALS.find(({ id }) => id === 'contracts')
  if (!signal) throw new Error('No signal')
  const read = (state: GameState) => signal.read(state, mods, 'firm')(getStock(state, largest.supplierId))
  const late = trade(signed, 10, overwhelmed)
  expect(read(late)).toBeLessThan(-0.005)
  expect(Math.abs(read(signed))).toBeLessThan(Math.abs(read(late)) / 2)
  const glance = signal.glance?.(late, mods, 'firm')
  expect(glance?.(getStock(late, largest.supplierId))).toBe(0)
  const after = trade(late, 200, overwhelmed)
  expect(after.trade.some(({ supplierId, isBroken }) => supplierId === largest.supplierId && !isBroken)).toBe(false)
  expect(Math.abs(read(after))).toBe(0)
})

test('a fixed price only moves money between the two', () => {
  const { goodId } = largest
  const dear = { ...signed, goods: { ...signed.goods, [goodId]: { ...signed.goods[goodId], price: 1.5 } } }
  const swings = [...getTradeResults({ ...dear, trade: [largest] }).values()].map(({ swing }) => swing)
  expect(swings).toHaveLength(2)
  expect(swings.reduce((sum, swing) => sum + swing, 0)).toBeCloseTo(0)
  expect(Math.max(...swings)).toBeGreaterThan(0)
})

test('contracts survive when a company closes or gets bought', () => {
  const closed = trade(closeCompany(signed, largest.supplierId), 90)
  expect(closed.trade.some(({ supplierId, customerId }) => [supplierId, customerId].includes(largest.supplierId))).toBe(false)
  expect(closed.trade.some(({ customerId, goodId }) => customerId === largest.customerId && goodId === largest.goodId)).toBe(true)
  const heir = inheritContracts(signed.trade, largest.supplierId, largest.customerId)
  expect(heir.some(({ supplierId, customerId }) => supplierId === customerId || supplierId === largest.supplierId)).toBe(false)
})

test('the page shows both sides, and never how well a contract goes', () => {
  const [supplier, customer] = [largest.supplierId, largest.customerId].map((id) => getCompanyPage(signed, id)?.contracts)
  expect(supplier?.sells.some(({ partner }) => partner.id === largest.customerId)).toBe(true)
  expect(customer?.buys.some(({ partner }) => partner.id === largest.supplierId)).toBe(true)
  expect(JSON.stringify([supplier, customer])).not.toMatch(/delivered|owed/)
})

test('a save keeps contracts, and an older one without them signs new ones', () => {
  const loaded = migrateSave(JSON.parse(JSON.stringify(signed)))
  expect(loaded?.trade).toEqual(signed.trade)
  const { trade: _trade, ...older } = JSON.parse(JSON.stringify(signed)) as GameState
  const upgraded = migrateSave(older)
  if (!upgraded) throw new Error('No save')
  expect(upgraded.trade).toEqual([])
  expect(trade(upgraded, 5).trade.length).toBeGreaterThan(100)
  const wrong = { ...signed, trade: [{ ...largest, supplierId: 'gone' }, { ...largest, goodId: 'gone' }, null] }
  expect(migrateSave(JSON.parse(JSON.stringify(wrong)))?.trade).toEqual([])
})

test('switched off, late deliveries cost nothing', () => {
  const late = trade(signed, 40, overwhelmed)
  const company = late.companies[largest.customerId]
  if (!company) throw new Error('No company')
  const on = getResults(late, company).profitAnnual
  setSwitchedOff(['feature:trade'])
  expect(getResults(late, company).profitAnnual).toBeCloseTo(getResults(late, { ...company, trade: undefined }).profitAnnual)
  expect(getResults(late, company).profitAnnual).not.toBeCloseTo(on)
})
