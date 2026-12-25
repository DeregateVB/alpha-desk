import {
  DAYS_PER_YEAR,
  FIND_OPEN_DAYS,
  SCOUT_HORIZON_YEARS,
  SCOUT_INTERVAL_DAYS,
  TICKS_PER_DAY,
} from '../data/config'
import { JUDGMENT_ERROR } from '../data/skillCurves'
import type { CompanyState, GameState, StakeKeeper } from '../types/game'
import { FIRM_ID } from './accounts'
import { getResults } from './company'
import { viewStory, type CompanyPage } from './companyPage'
import { readCurve } from './decision'
import { isStake } from './deals'
import { getGoodName, getMainGood } from './goods'
import { getDemand, getPace } from './growth'
import { ARGUMENTS, canScout, getScoutSkill } from './scouting'
import { getStakeSaleValue, getStakeWorth } from './stakes'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'

/** Derived values for finds and stakes. It never shows how good a company really is. */

/** What the owners tell anyone who asks. */
export interface CompanyBooks {
  name: string
  /** Where it comes from. Null if nobody knows. */
  story: CompanyPage['story']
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
  /** Names of traders who said no. */
  refused: string[]
  /** Whether any trader is there who could look at it. */
  hasTraders: boolean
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
  /** Who looks after it. Null for a deal, or if nobody does. */
  keeper: { name: string; text: string } | null
  /** The player may sell it only if nobody else could. */
  canSell: boolean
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

function readCompanies(state: GameState): Pick<ScoutingView, 'finds' | 'stakes'> {
  const readDemand = getDemand(state)
  const readBooks = (id: string): CompanyBooks | null => {
    const company = Object.hasOwn(state.companies, id) ? state.companies[id] : undefined
    if (!company) return null
    const { revenueAnnual, profitAnnual } = getResults(state, company)
    return {
      name: company.name,
      story: viewStory(state, company),
      product: getProductName(company),
      revenueAnnual,
      profitAnnual,
      growthAnnual: Math.expm1(getPace(company, readDemand(company, id)).pace),
    }
  }
  const hasTraders = hasGemTraders(state)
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
          refused: find.refused.map(({ name }) => name),
          hasTraders,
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
      keeper: stake.keeper ? { name: stake.keeper.name, text: getKeeperText(stake.keeper) } : null,
      canSell: !hasTraders && !state.deals.held.some((held) => isStake(held) && held.subjectId === stake.companyId),
      yearsHeld: (state.tick - stake.boughtTick) / TICKS_PER_DAY / DAYS_PER_YEAR,
      history: stake.history,
    })),
  }
}

const hasGemTraders = ({ staff }: GameState): boolean =>
  staff.some((member) => canDo(member, 'trade') && member.accountId === FIRM_ID)

/** Why a trader bought a part of a small company, by what decided it. Another taste is one more entry. */
const KEEPER_TEXTS: Readonly<Record<string, string>> = {
  temptation: 'Its sales are shooting up. I had to be part of it.',
  small: 'I love companies that nobody has heard of.',
  bold: 'Somebody has to dare something.',
}

function getKeeperText({ estimate, reason, isConvinced }: StakeKeeper): string {
  if (estimate === null) return 'I took it over and look after it now.'
  const why = KEEPER_TEXTS[reason ?? ''] ?? 'I did the sums, and it should earn more than it costs.'
  return isConvinced ? `${why} Without the analyst I would not have bought it.` : why
}

const getProductName = (company: CompanyState): string => {
  const goodId = getMainGood(company)
  return goodId ? getGoodName(goodId) : 'Nothing'
}
