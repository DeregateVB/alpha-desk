import {
  FUND_BOOK_MULT,
  FUND_EXPECTED_RETURN,
  FUND_MANAGEMENT_FEE,
  FUND_MIN_FIRM_WORTH,
  FUND_PERFORMANCE_FEE,
  FUND_QUARTER_DAYS,
  TICKS_PER_DAY,
} from '../data/config'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { GameState, StaffMember } from '../types/game'
import { FIRM_ID, FUND_ID, getAccount } from './accounts'
import {
  getFlowShare,
  getFundOffer,
  getFundWorth,
  getMoodParts,
  getOwed,
  getUnitPrice,
  type FundOffer,
  type MoodPart,
} from './fund'
import { getDeskCapacity } from './desk'
import { getPositions } from './positions'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'

/** Derived values for the hedge fund's page, so that components never do game math. */

export interface FundOfferView extends FundOffer {
  minFirmWorth: number
  canPay: boolean
  managementFee: number
  performanceFee: number
  /** What investors hope for, per year. */
  expectedReturn: number
}

export function getFundOfferView(state: GameState): FundOfferView {
  const offer = getFundOffer(state)
  return {
    ...offer,
    minFirmWorth: FUND_MIN_FIRM_WORTH,
    canPay: state.accounts.firm.cash >= offer.licence,
    managementFee: FUND_MANAGEMENT_FEE,
    performanceFee: FUND_PERFORMANCE_FEE,
    expectedReturn: FUND_EXPECTED_RETURN,
  }
}

export interface FundPersonView {
  id: string
  name: string
  title: string
  isTrader: boolean
  isWorking: boolean
  /** Value of their open trades. */
  invested: number
}

export interface FundReportView {
  key: string
  daysAgo: number
  gain: number
  marketGain: number
  fees: number
  joined: number
  left: number
}

export interface FundView {
  name: string
  worth: number
  cash: number
  /** What its traders can invest at most. Investors bring no more than that. */
  capacity: number
  /** Of a unit since the fund opened, after wages and fees. */
  totalReturn: number
  /** So far in this quarter, before fees. */
  quarterReturn: number
  daysToReport: number
  feesPaid: number
  /** Asked back by investors or due to the firm, and not paid yet. */
  owed: number
  /** Null before the first report. */
  mood: { parts: MoodPart[]; flowShare: number } | null
  team: FundPersonView[]
  /** People of the firm who could work for the fund. */
  others: FundPersonView[]
  hasTrader: boolean
  /** How much more than for the firm a trader may invest here. */
  traderMoneyMult: number
  /** Newest first. */
  reports: FundReportView[]
}

/** Null while the player has no fund. */
export function getFundView(state: GameState): FundView | null {
  const { fund } = state
  const account = getAccount(state, FUND_ID)
  if (!fund || !account) return null
  const unitPrice = getUnitPrice(state)
  const { quarter, reports } = fund
  const daysRun = Math.floor((state.tick - quarter.startTick) / TICKS_PER_DAY)
  const getPeople = (accountId: string) =>
    state.staff
      .filter((member) => member.accountId === accountId)
      .map((member) => getPersonView(state, member))
  const team = getPeople(FUND_ID)
  return {
    name: account.name,
    worth: getFundWorth(state),
    cash: account.cash,
    capacity: getDeskCapacity(state, FUND_ID),
    totalReturn: unitPrice - 1,
    quarterReturn: quarter.unitPrice > 0 ? unitPrice / quarter.unitPrice - 1 : 0,
    daysToReport: Math.max(0, FUND_QUARTER_DAYS - daysRun),
    feesPaid: fund.feesPaid,
    owed: getOwed(state, FUND_ID),
    mood:
      reports.length > 0
        ? { parts: getMoodParts(reports), flowShare: getFlowShare(reports) }
        : null,
    team,
    others: getPeople(FIRM_ID),
    traderMoneyMult: FUND_BOOK_MULT,
    hasTrader: team.some(({ isTrader }) => isTrader),
    reports: reports.map(({ tick, ...report }) => ({
      ...report,
      key: String(tick),
      daysAgo: Math.floor((state.tick - tick) / TICKS_PER_DAY),
    })),
  }
}

const getPersonView = (state: GameState, member: StaffMember): FundPersonView => ({
  id: member.id,
  name: member.name,
  title: ARCHETYPES_BY_ID.get(member.archetypeId)?.name ?? '',
  isTrader: canDo(member, 'trade'),
  isWorking: isWorking(member),
  invested: getPositions(state, member).reduce(
    (sum, { assetId, shares }) => sum + shares * (state.assets[assetId]?.price ?? 0),
    0,
  ),
})
