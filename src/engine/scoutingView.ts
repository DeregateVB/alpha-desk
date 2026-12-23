import {
  DAYS_PER_YEAR,
  FIND_OPEN_DAYS,
  SCOUT_HORIZON_YEARS,
  SCOUT_INTERVAL_DAYS,
  TICKS_PER_DAY,
} from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import { JUDGMENT_ERROR } from '../data/skillCurves'
import type { CompanyState, GameState } from '../types/game'
import { getResults } from './company'
import { readCurve } from './decision'
import { getDemand, getPace } from './growth'
import { ARGUMENTS, canScout, getScoutSkill, getStakeOptions } from './scouting'
import { getStakeSaleValue, getStakeWorth } from './stakes'
import { isWorking } from './staffMember'

/** Derived values for finds and stakes. It never shows how good a company really is. */

/** What the owners tell anyone who asks. */
export interface CompanyBooks {
  name: string
  product: string
  revenueAnnual: number
  profitAnnual: number
  /** Of sales, per year. 0.1 = 10%. */
  growthAnnual: number
}

export interface FindView {
  id: number
  books: CompanyBooks
  analystName: string
  /** Rounded, as on the staff tab. */
  skill: number
  text: string
  asked: number
  /** What the analyst expects a dollar to become, give or take their usual error. */
  expected: { low: number; high: number }
  daysLeft: number
  options: { amount: number; share: number }[]
}

export interface StakeView {
  companyId: string
  accountId: string
  /** Null for a moment, when the company is gone and the day is not over. */
  books: CompanyBooks | null
  name: string
  share: number
  paid: number
  worth: number
  saleValue: number
  foundBy: string | null
  yearsHeld: number
  history: number[]
}

export interface ScoutingView {
  horizonYears: number
  openDays: number
  intervalDays: number
  finds: FindView[]
  stakes: StakeView[]
  /** Analysts who look around now, with how well they judge unknown companies. */
  scouts: { id: string; name: string; skill: number; isWorking: boolean }[]
}

export function getScoutingView(state: GameState): ScoutingView {
  const isEmpty = state.scouting.finds.length + state.stakes.length === 0
  const { finds, stakes } = isEmpty ? { finds: [], stakes: [] } : readCompanies(state)
  return {
    horizonYears: SCOUT_HORIZON_YEARS,
    openDays: FIND_OPEN_DAYS,
    intervalDays: SCOUT_INTERVAL_DAYS,
    finds,
    stakes,
    scouts: state.staff.filter(canScout).map((member) => ({
      id: member.id,
      name: member.name,
      skill: Math.round(getScoutSkill(member)),
      isWorking: isWorking(member),
    })),
  }
}

/** The newest find, and how many wait for an answer. Cheap, because every tab shows it. */
export function getLatestFind(
  state: GameState,
): { analystName: string; companyName: string; count: number } | null {
  const { finds } = state.scouting
  const latest = finds.at(-1)
  const company = latest && state.companies[latest.companyId]
  return company
    ? { analystName: latest.analystName, companyName: company.name, count: finds.length }
    : null
}

function readCompanies(state: GameState): Pick<ScoutingView, 'finds' | 'stakes'> {
  const readDemand = getDemand(state)
  const readBooks = (id: string): CompanyBooks | null => {
    const company = Object.hasOwn(state.companies, id) ? state.companies[id] : undefined
    if (!company) return null
    const { revenueAnnual, profitAnnual } = getResults(state, company)
    return {
      name: company.name,
      product: getProductName(company),
      revenueAnnual,
      profitAnnual,
      growthAnnual: Math.expm1(getPace(company, readDemand(company, id)).pace),
    }
  }
  return {
    finds: state.scouting.finds.flatMap((find): FindView[] => {
      const books = readBooks(find.companyId)
      if (!books) return []
      const error = readCurve(JUDGMENT_ERROR, find.skill)
      return [
        {
          id: find.id,
          books,
          analystName: find.analystName,
          skill: Math.round(find.skill),
          text: ARGUMENTS.find(({ id }) => id === find.argumentId)?.text ?? '',
          asked: find.asked,
          expected: { low: Math.max(0, find.estimate - error), high: find.estimate + error },
          daysLeft: Math.ceil((find.endTick - state.tick) / TICKS_PER_DAY),
          options: getStakeOptions(state, find),
        },
      ]
    }),
    stakes: state.stakes.map((stake) => ({
      companyId: stake.companyId,
      accountId: stake.accountId,
      books: readBooks(stake.companyId),
      name: stake.name,
      share: stake.share,
      paid: stake.paid,
      worth: getStakeWorth(state, stake),
      saleValue: getStakeSaleValue(state, stake),
      foundBy: stake.foundBy,
      yearsHeld: (state.tick - stake.boughtTick) / TICKS_PER_DAY / DAYS_PER_YEAR,
      history: stake.history,
    })),
  }
}

const getProductName = ({ lines }: CompanyState): string => {
  const main = lines.toSorted((a, b) => b.share - a.share)[0]
  return GOODS_BY_ID.get(main?.goodId ?? '')?.name ?? 'Nothing'
}
