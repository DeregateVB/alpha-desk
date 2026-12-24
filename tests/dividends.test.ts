import { expect, test } from 'vitest'
import { getAccount, setAccount } from '../src/engine/accounts'
import { buyAsset, setReinvesting, setReserve, type ActionResult } from '../src/engine/actions'
import { getMarket } from '../src/engine/listings'
import { getFreeHolding } from '../src/engine/positions'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const start = createInitialState(1)
const payer = getMarket(start).assets.find(({ dividendYieldAnnual }) => dividendYieldAnnual > 0.02)!
/** 60 of 100 shares belong to a trader who is away, so that nobody trades. */
function hold(): GameState {
  const { firm } = start.accounts
  const bought = unwrap(buyAsset(setAccount(start, { ...firm, cash: 1e6 }), payer.id, 100))
  const { costBasis } = bought.accounts.firm.holdings[payer.id]!
  const position = {
    traderId: 'away', accountId: 'firm', assetId: payer.id, shares: 60, costBasis: costBasis * 0.6,
    costs: 0, openedTick: 0, research: null,
  }
  return { ...bought, desk: { ...bought.desk, positions: [position] } }
}
const sharesOf = (state: GameState) => state.accounts.firm.holdings[payer.id]?.shares ?? 0
const DAYS = Math.ceil(payer.payoutIntervalTicks / 20) + 2

test('dividends buy more shares for whoever looks after them, once the reserve is full', () => {
  expect(sharesOf(runDays(hold(), DAYS))).toBe(100)

  const reinvesting = unwrap(setReinvesting(hold(), 'firm', true))
  const after = runDays(reinvesting, DAYS)
  expect(sharesOf(after)).toBeGreaterThan(100)
  const free = getFreeHolding(after, after.accounts.firm, payer.id)!
  expect(free.shares / sharesOf(after)).toBeCloseTo(0.4)

  const saving = unwrap(setReserve(reinvesting, 'firm', { unit: 'money', size: 1e8 }))
  expect(sharesOf(runDays(saving, DAYS))).toBe(100)
  expect(setReinvesting(start, 'nobody', true).ok).toBe(false)
})

test('an older save goes on with what most of its shares did', () => {
  const load = (drip: Record<string, boolean>) => {
    const { firm } = hold().accounts
    const old = { ...hold(), saveVersion: 6, accounts: { firm: { ...firm, drip } } }
    return getAccount(migrateSave(JSON.parse(JSON.stringify(old)))!, 'firm')?.reinvestsDividends
  }
  expect(load({ [payer.id]: true })).toBe(true)
  expect(load({ [payer.id]: false })).toBe(false)
  expect(load({})).toBe(false)
})
