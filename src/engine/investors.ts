import {
  DAYS_PER_YEAR,
  GROWTH_HOPE_LIMIT,
  GROWTH_HOPE_YEARS,
  GUIDANCE_CUT,
  GUIDANCE_LIMIT,
  GUIDANCE_PART,
  LAST_RESERVES,
  REPORT_INTERVAL_DAYS,
  REPORT_NEWS_SIZE,
  TICKS_PER_DAY,
  TROUBLE_STAYS,
  TURNAROUND_VALUE,
} from '../data/config'
import type {
  CatalystKind,
  CompanyReport,
  CompanyState,
  GameModifiers,
  GameState,
  StockDefinition,
} from '../types/game'
import { getLastingProfit, getPlainProfit, getReserves, getStockCompany, getValueOfProfit } from './company'
import { getPassingTrouble } from './companyEffects'
import { record } from './journal'
import { getMarket, issueShares } from './listings'
import { getScarcity } from './supply'
import { isFeatureOn } from './switches'

/**
 * What investors know and hope for. They learn how a company does from its reports,
 * and expect its growth to go on for a while. The price follows them, so a stock
 * falls when a report shows that the growth was not real.
 */

const createReport = (
  state: GameState,
  company: CompanyState,
  growthAnnual: number,
): CompanyReport => ({
  tick: state.tick,
  revenueAnnual: company.revenueAnnual,
  profitAnnual: getPlainProfit(state, company),
  troubleAnnual: getPassingTrouble(company),
  growthAnnual,
  reserves: getReserves(company),
})

/** The last report. A company that has none yet is seen as it is, without growth. */
export const getReport = (state: GameState, def: StockDefinition): CompanyReport =>
  state.reports[def.id] ?? createReport(state, getStockCompany(state, def), 0)

/** Growth that a company expects: customers who wait for it, or those who are about to leave. */
function getGuidance({ demandAnnual, revenueAnnual }: CompanyState): number {
  const gap = GUIDANCE_PART * Math.log(demandAnnual / revenueAnnual)
  return Number.isFinite(gap) ? Math.min(GUIDANCE_LIMIT, Math.max(-GUIDANCE_LIMIT, gap)) : 0
}

/** What the company would report today. Only `Signal`s may look at it. */
export function getNextReport(state: GameState, def: StockDefinition): CompanyReport {
  const company = getStockCompany(state, def)
  const last = state.reports[def.id]
  // A few days say little about a year, so they count as a whole quarter.
  const days = Math.max(REPORT_INTERVAL_DAYS, last ? (state.tick - last.tick) / TICKS_PER_DAY : 0)
  const growth = last ? Math.log(company.revenueAnnual / last.revenueAnnual) : 0
  const growthAnnual = Number.isFinite(growth) ? growth * (DAYS_PER_YEAR / days) : 0
  const now = createReport(state, company, growthAnnual)
  if (!isFeatureOn('catalysts')) return now
  const guidance = getGuidance(company)
  return { ...now, guidance, guidanceDelta: guidance - (last?.guidance ?? guidance) }
}

/** Costs of lost trust that investors do not expect to last. */
export const getPassingCosts = (troubleAnnual: number): number => troubleAnnual * (1 - TROUBLE_STAYS)

/**
 * What investors think one share is worth, by the last report or another one. Prices of
 * goods are public, so what they do to the profit counts at once. Costs of lost trust mostly
 * pass, so they count for less. Scarce shares cost more.
 */
export function getExpectedValue(
  state: GameState,
  def: StockDefinition,
  { revenueAnnual, profitAnnual, troubleAnnual, growthAnnual, guidance = 0, reserves = 1 }: CompanyReport = getReport(state, def),
): number {
  const company = getStockCompany(state, def)
  const goodsShift = getLastingProfit(state, company) - getPlainProfit(state, company)
  const growth = Math.min(GROWTH_HOPE_LIMIT, Math.max(-GROWTH_HOPE_LIMIT, growthAnnual + guidance))
  const hope = Math.exp(growth * GROWTH_HOPE_YEARS)
  // Losses eat up the reserves, so a price sinks step by step towards a bankruptcy.
  const hopeLeft = isFeatureOn('reserves') ? TURNAROUND_VALUE * reserves : 0
  const turnaround = hopeLeft * def.company.netMargin * revenueAnnual
  const lasting = profitAnnual + getPassingCosts(troubleAnnual) + goodsShift
  return getValueOfProfit(def, Math.max(lasting, turnaround)) * hope * getScarcity(state, def)
}

/** What investors pay for a dollar of yearly profit in a sector. */
export function getUsualPriceEarnings(
  state: Pick<GameState, 'listings'>,
  sector: string | undefined,
): number {
  const { stocks } = getMarket(state)
  const peers = stocks.filter((def) => def.sector === sector)
  return median(
    (peers.length > 0 ? peers : stocks).map(
      ({ basePrice, company }) =>
        (basePrice * company.sharesOutstanding) / (company.revenueAnnual * company.netMargin),
    ),
  )
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 15
}

/** Companies report on different days, so that there is always some news. */
export function getDaysToReport(state: GameState, def: StockDefinition): number {
  const last = state.reports[def.id]
  const day = Math.floor(state.tick / TICKS_PER_DAY)
  if (last) return Math.max(0, Math.floor(last.tick / TICKS_PER_DAY) + REPORT_INTERVAL_DAYS - day)
  const index = getMarket(state).stocks.findIndex(({ id }) => id === def.id)
  return REPORT_INTERVAL_DAYS - 1 - ((day + index) % REPORT_INTERVAL_DAYS)
}

/** Why a report surprised people. The first that fits is the headline. */
interface Headline {
  id: string
  label: string
  tone: 'up' | 'down'
  fits: (surprise: number, company: CompanyState, before: CompanyReport, now: CompanyReport) => boolean
}

const HEADLINES: readonly Headline[] = [
  {
    id: 'last-reserves',
    label: 'Runs out of money',
    tone: 'down',
    fits: (surprise, _company, _before, { reserves = 1 }) => surprise < 0 && reserves < LAST_RESERVES,
  },
  {
    id: 'losses',
    label: 'Loses money and lives on its reserves',
    tone: 'down',
    fits: (surprise, _company, _before, { profitAnnual }) => surprise < 0 && profitAnnual < 0,
  },
  {
    id: 'strain',
    label: 'Grew too fast, and it shows',
    tone: 'down',
    fits: (surprise, { strain }, before) =>
      surprise < 0 && strain > 0.3 && before.growthAnnual > 0,
  },
  {
    id: 'losing-customers',
    label: 'Losing customers',
    tone: 'down',
    fits: (surprise, _company, _before, { growthAnnual }) => surprise < 0 && growthAnnual < -0.05,
  },
  {
    id: 'slower-growth',
    label: 'Growth slows down',
    tone: 'down',
    fits: (surprise, _company, before, now) =>
      surprise < 0 && now.growthAnnual < before.growthAnnual - 0.05,
  },
  {
    id: 'guidance-cut',
    label: 'Expects less from here on',
    tone: 'down',
    fits: (surprise, _company, _before, { guidanceDelta = 0 }) => surprise < 0 && guidanceDelta < -GUIDANCE_CUT,
  },
  { id: 'weak', label: 'Weak report', tone: 'down', fits: (surprise) => surprise < 0 },
  {
    id: 'growth',
    label: 'Winning customers',
    tone: 'up',
    fits: (_surprise, _company, _before, { growthAnnual }) => growthAnnual > 0.05,
  },
  { id: 'strong', label: 'Strong report', tone: 'up', fits: () => true },
]

export const getReportTone = (headlineId: string): 'up' | 'down' | 'mixed' =>
  HEADLINES.find(({ id }) => id === headlineId)?.tone ?? 'mixed'

/** Smaller surprises are no reason for anything. */
const LEAST_SURPRISE_BPS = 200

function describeSurprise(surprise: number, { guidanceDelta = 0 }: CompanyReport): Pick<CompanyReport, 'surpriseBps' | 'catalystKind'> {
  const surpriseBps = Math.round(Math.min(10, surprise) * 10_000) || 0
  const catalystKind: CatalystKind | undefined =
    guidanceDelta <= -GUIDANCE_CUT ? 'guidanceCut'
    : guidanceDelta >= GUIDANCE_CUT ? 'guidanceUp'
    : surpriseBps >= LEAST_SURPRISE_BPS ? 'beat'
    : surpriseBps <= -LEAST_SURPRISE_BPS ? 'miss'
    : undefined
  return { surpriseBps, ...(catalystKind && { catalystKind }) }
}

/** Once per market day: companies whose turn it is report, and big surprises are news. */
export function publishReports(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  // About once per round of reports, a few new shares.
  if ((state.tick / TICKS_PER_DAY) % REPORT_INTERVAL_DAYS === 0) state = issueShares(state)
  const due = getMarket(state).stocks.filter((def) => getDaysToReport(state, def) === 0)
  if (due.length === 0) return state
  const reports = { ...state.reports }
  let next = state
  for (const def of due) {
    const before = getReport(state, def)
    const now = getNextReport(state, def)
    const surprise =
      getExpectedValue(state, def, now) / Math.max(getExpectedValue(state, def, before), 1e-9) - 1
    reports[def.id] = isFeatureOn('catalysts') ? { ...now, ...describeSurprise(surprise, now) } : now
    if (Math.abs(surprise) < REPORT_NEWS_SIZE) continue
    const company = getStockCompany(state, def)
    const headline = HEADLINES.find(({ fits }) => fits(surprise, company, before, now))
    if (!headline) continue
    next = record(next, {
      kind: 'report',
      subjectId: headline.id,
      label: headline.label,
      targetId: def.id,
    })
  }
  return { ...next, reports }
}

/** Public figures from the last report, as anyone can look them up. */
export interface CompanyFigures {
  marketCap: number
  revenueAnnual: number
  profitAnnual: number
  /** Of the revenue, per year. 0.1 = 10%. */
  growthAnnual: number
  earningsPerShare: number
  /** Null for a company that loses money. */
  priceEarnings: number | null
}

export function getCompanyFigures(state: GameState, def: StockDefinition): CompanyFigures {
  const price = state.assets[def.id]?.price ?? def.basePrice
  const { revenueAnnual, profitAnnual, growthAnnual } = getReport(state, def)
  const earningsPerShare = profitAnnual / def.company.sharesOutstanding
  return {
    marketCap: price * def.company.sharesOutstanding,
    revenueAnnual,
    profitAnnual,
    growthAnnual: Math.expm1(growthAnnual),
    earningsPerShare,
    priceEarnings: earningsPerShare > 0 ? price / earningsPerShare : null,
  }
}
