import {
  FUND_BENCHMARK_ID,
  FUND_EXPECTED_RETURN,
  FUND_LEAST_MONEY,
  FUND_LICENCE_COST,
  FUND_MANAGEMENT_FEE,
  FUND_MARKET_WEIGHT,
  FUND_MAX_JOINING,
  FUND_MAX_LEAVING,
  FUND_MIN_FIRM_WORTH,
  FUND_PATIENCE,
  FUND_PERFORMANCE_FEE,
  FUND_QUARTER_DAYS,
  FUND_REPORT_MEMORY,
  DAYS_PER_YEAR,
} from '../data/config'
import type { AccountId, FundReport, FundState, GameState } from '../types/game'
import { FUND_ID, getAccount, setAccount } from './accounts'
import { getHandledMoney } from './handledMoney'
import { getRescueDebt } from './rescue'
import { canDo } from './staffTasks'
import { getAccountWorth } from './worth'

/**
 * Facts about the player's hedge fund: what a unit is worth, what the firm earns, and
 * what investors think. `fundStage.ts` makes things happen. The fund's traders are
 * normal staff whose account is the fund, so the desk needs no code for them.
 */

const QUARTERS_PER_YEAR = DAYS_PER_YEAR / FUND_QUARTER_DAYS

type HasMarket = Pick<GameState, 'assets'>

/** Price of what investors compare the fund with. */
export const getBenchmarkPrice = ({ assets }: HasMarket): number =>
  assets[FUND_BENCHMARK_ID]?.price ?? 0

export function createFund(state: HasMarket & Pick<GameState, 'tick'>, money: number): FundState {
  return {
    openedTick: state.tick,
    // A unit starts at $1.
    units: money,
    unitsLeaving: 0,
    highestUnitPrice: 1,
    feesOwed: 0,
    feesPaid: 0,
    quarter: { startTick: state.tick, unitPrice: 1, marketPrice: getBenchmarkPrice(state) },
    reports: [],
  }
}

export interface FundOffer {
  /** Investors trust the firm. */
  isTrusted: boolean
  /** What the first investors bring. */
  money: number
  licence: number
}

export function getFundOffer(state: GameState): FundOffer {
  const worth = getAccountWorth(state, state.accounts.firm) - getRescueDebt(state)
  // More than that would only lie around, and the firm would earn fees for nothing.
  const handled = state.staff
    .filter((member) => canDo(member, 'trade'))
    .reduce((sum, trader) => sum + getHandledMoney(trader, FUND_ID), 0)
  const money = Math.max(FUND_LEAST_MONEY, handled)
  return { isTrusted: worth >= FUND_MIN_FIRM_WORTH, money, licence: money * FUND_LICENCE_COST }
}

/** What belongs to the investors: everything in the fund, less the fees it owes. */
export function getFundWorth(state: Omit<GameState, 'briefing'>): number {
  const account = getAccount(state, FUND_ID)
  if (!account || !state.fund) return 0
  return Math.max(0, getAccountWorth(state, account) - state.fund.feesOwed)
}

export const getUnitPrice = (state: Omit<GameState, 'briefing'>): number =>
  state.fund && state.fund.units > 0 ? getFundWorth(state) / state.fund.units : 0

/** What an account has to pay out to others soon. Only a fund ever owes anything. */
export function getOwed(state: GameState, accountId: AccountId): number {
  if (accountId !== FUND_ID || !state.fund) return 0
  return state.fund.feesOwed + state.fund.unitsLeaving * getUnitPrice(state)
}

// Fees ------------------------------------------------------------------------

interface FundFee {
  id: string
  label: string
  /** Due for one quarter. */
  getDue: (fund: FundState, unitPrice: number) => number
}

/** Everything the firm earns with the fund. A new kind of fee is one more entry. */
const FUND_FEES: readonly FundFee[] = [
  {
    id: 'management',
    label: 'Of the money',
    getDue: ({ units }, unitPrice) => (units * unitPrice * FUND_MANAGEMENT_FEE) / QUARTERS_PER_YEAR,
  },
  {
    id: 'performance',
    label: 'Of new gains',
    getDue: ({ units, highestUnitPrice }, unitPrice) =>
      units * Math.max(0, unitPrice - highestUnitPrice) * FUND_PERFORMANCE_FEE,
  },
]

export const getFeesDue = (fund: FundState, unitPrice: number): number =>
  FUND_FEES.reduce((sum, fee) => sum + fee.getDue(fund, unitPrice), 0)

/** What the firm usually earns with the fund per market day, from its last reports. */
export function getAverageFees({ fund }: Pick<GameState, 'fund'>): number {
  if (!fund || fund.reports.length === 0) return 0
  const total = fund.reports.reduce((sum, { fees }) => sum + fees, 0)
  return total / (fund.reports.length * FUND_QUARTER_DAYS)
}

/** Pays the firm as much of its fees as the fund has cash. The only way money goes between them. */
export function payFees(state: GameState): GameState {
  const { fund } = state
  const account = getAccount(state, FUND_ID)
  if (!fund || !account) return state
  const paid = Math.min(fund.feesOwed, Math.max(0, account.cash))
  if (paid <= 0) return state
  const { firm } = state.accounts
  const next = setAccount(state, { ...account, cash: account.cash - paid })
  return {
    ...setAccount(next, { ...firm, cash: firm.cash + paid }),
    fund: { ...fund, feesOwed: fund.feesOwed - paid, feesPaid: fund.feesPaid + paid },
  }
}

// Investors -------------------------------------------------------------------

/** Average of all reports as a yearly rate. Newer ones count more. */
function getYearly(reports: readonly FundReport[], read: (report: FundReport) => number): number {
  let sum = 0
  let weights = 0
  reports.forEach((report, i) => {
    const weight = FUND_REPORT_MEMORY ** i
    sum += read(report) * weight
    weights += weight
  })
  return weights > 0 ? (sum / weights) * QUARTERS_PER_YEAR : 0
}

export const getYearlyReturn = (reports: readonly FundReport[]): number =>
  getYearly(reports, ({ gain }) => gain)

interface MoodSource {
  id: string
  label: string
  /** 0.1 = this alone makes investors add 10% to the fund per quarter. */
  getMood: (reports: readonly FundReport[]) => number
}

/** What makes investors join or leave. Fame, advertising or risk would be one more entry. */
const MOOD_SOURCES: readonly MoodSource[] = [
  {
    id: 'return',
    label: 'Your return',
    getMood: (reports) => getYearlyReturn(reports) - FUND_EXPECTED_RETURN,
  },
  {
    id: 'market',
    label: 'Compared with the index fund',
    getMood: (reports) =>
      FUND_MARKET_WEIGHT * getYearly(reports, ({ gain, marketGain }) => gain - marketGain),
  },
]

export interface MoodPart {
  id: string
  label: string
  mood: number
}

/** What each source adds. All 0 before the first report. */
export function getMoodParts(reports: readonly FundReport[]): MoodPart[] {
  const seen = reports.reduce((sum, _, i) => sum + FUND_REPORT_MEMORY ** i, 0)
  const certainty = seen / (seen + FUND_PATIENCE)
  return MOOD_SOURCES.map(({ id, label, getMood }) => ({
    id,
    label,
    mood: seen > 0 ? getMood(reports) * certainty : 0,
  }))
}

/** Part of the fund that joins in a quarter, or leaves if negative. */
export function getFlowShare(reports: readonly FundReport[]): number {
  const mood = getMoodParts(reports).reduce((sum, part) => sum + part.mood, 0)
  return Math.min(FUND_MAX_JOINING, Math.max(-FUND_MAX_LEAVING, mood))
}
