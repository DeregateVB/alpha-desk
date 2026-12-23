import {
  FUND_MIN_SIZE,
  FUND_QUARTER_DAYS,
  FUND_REPORTS_KEPT,
  TICKS_PER_DAY,
} from '../data/config'
import type { FundReport, FundState, GameState } from '../types/game'
import { FUND_ID, getAccount, setAccount } from './accounts'
import { closeFund, sellUnmanaged } from './actions'
import { getDeskCapacity } from './desk'
import {
  getBenchmarkPrice,
  getFeesDue,
  getFlowShare,
  getFundWorth,
  getUnitPrice,
  payFees,
} from './fund'

/**
 * Once per market day the fund pays what it owes. At the end of a quarter the firm
 * charges its fees, and investors read the report and decide to join, stay or leave.
 */
export function runFund(state: GameState): GameState {
  if (!state.fund || state.tick % TICKS_PER_DAY !== 0) return state
  // Shares of a trader who left the fund. The player does not trade here.
  let next = sellUnmanaged(state, FUND_ID)
  if (next.tick - state.fund.quarter.startTick >= FUND_QUARTER_DAYS * TICKS_PER_DAY) {
    next = endQuarter(next, state.fund)
  }
  next = payInvestors(payFees(next))
  if (getFundWorth(next) >= FUND_MIN_SIZE) return next
  const closed = closeFund(next)
  return closed.ok ? closed.state : next
}

function endQuarter(state: GameState, fund: FundState): GameState {
  const account = getAccount(state, FUND_ID)
  const before = getUnitPrice(state)
  if (!account || before <= 0) return state

  const fees = getFeesDue(fund, before)
  const charged: GameState = { ...state, fund: { ...fund, feesOwed: fund.feesOwed + fees } }
  const unitPrice = getUnitPrice(charged)
  const marketPrice = getBenchmarkPrice(state)
  const { quarter } = fund
  const report: FundReport = {
    tick: state.tick,
    gain: quarter.unitPrice > 0 ? unitPrice / quarter.unitPrice - 1 : 0,
    marketGain: quarter.marketPrice > 0 ? marketPrice / quarter.marketPrice - 1 : 0,
    fees,
    joined: 0,
    left: 0,
  }
  // Those who are already leaving have made up their minds.
  const staying = fund.units - fund.unitsLeaving
  const flow = getFlowShare([report, ...fund.reports]) * staying
  // Nobody pays fees for money that would only lie around.
  const room = Math.max(0, getDeskCapacity(state, FUND_ID) / unitPrice - staying)
  const joining = Math.min(room, Math.max(0, flow))
  const leaving = Math.max(0, -flow)
  report.joined = joining * unitPrice
  report.left = leaving * unitPrice

  return {
    ...setAccount(charged, { ...account, cash: account.cash + report.joined }),
    fund: {
      ...fund,
      feesOwed: fund.feesOwed + fees,
      units: fund.units + joining,
      unitsLeaving: fund.unitsLeaving + leaving,
      highestUnitPrice: Math.max(fund.highestUnitPrice, unitPrice),
      quarter: { startTick: state.tick, unitPrice, marketPrice },
      reports: [report, ...fund.reports].slice(0, FUND_REPORTS_KEPT),
    },
  }
}

/** Those who leave get what their units are worth, as far as there is cash. */
function payInvestors(state: GameState): GameState {
  const { fund } = state
  const account = getAccount(state, FUND_ID)
  const unitPrice = getUnitPrice(state)
  if (!fund || !account || fund.unitsLeaving <= 0 || unitPrice <= 0) return state
  // Fees that are still owed come first.
  const cash = Math.max(0, account.cash - fund.feesOwed)
  const units = Math.min(fund.unitsLeaving, cash / unitPrice)
  if (units <= 0) return state
  return {
    ...setAccount(state, { ...account, cash: account.cash - units * unitPrice }),
    fund: { ...fund, units: fund.units - units, unitsLeaving: fund.unitsLeaving - units },
  }
}
