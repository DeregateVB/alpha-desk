import {
  MIN_REPORT_CALLS,
  REPORT_GREAT,
  REPORT_MIN_DAYS,
  REPORT_SMALL_FIRM,
  TICKS_PER_DAY,
  TICK_DT,
} from '../data/config'
import type { GameState, StaffMember, WorkCall, WorkReport } from '../types/game'
import { FUND_ID, getAccount } from './accounts'
import { getBacking, getCoachingOf, getDeskLeader, getDeskTraders } from './backing'
import { findJobOf } from './clients'
import { getClientManager, getClientSize, getDeal } from './clientTime'
import { getDealmaker } from './deals'
import { getEngineer } from './engineering'
import { getEngineerFacts } from './engineerView'
import { getTraderBudget } from './desk'
import { getCleaningCosts, getCleaningGain, getOfficeManager } from './housekeeping'
import { getHrManager } from './insight'
import { getAssetLabel } from './listings'
import { getInvestable } from './reserve'
import { getBrought } from './staffReports'
import { getRiskOfficer } from './riskOffice'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/** Whether somebody is worth their wage, in words and numbers. Everything here only reads. */

export type ReportTone = 'up' | 'down' | 'warn' | 'muted'

export interface ReportView {
  /** One short line. */
  verdict: { text: string; tone: ReportTone }
  /** Why, or what could change it. */
  reason: string | null
  /** Dollars per minute of the last while. Null for work that no money can measure. */
  lately: { brought: number; dividends: number; paid: number } | null
  /** Everything since they were hired. */
  total: { label: string; brought: number; paid: number; other: number } | null
  /** How often they were right. */
  hits: { label: string; right: number; total: number } | null
  best: CallView | null
  worst: CallView | null
  /** What they did that no money can measure. */
  facts: { label: string; value: string }[]
}

export interface CallView {
  ticker: string
  money: number
  daysAgo: number
}

type Verdict = Pick<ReportView, 'verdict' | 'reason'>

const say = (text: string, tone: ReportTone, reason: string | null = null): Verdict => ({ verdict: { text, tone }, reason })

const count = (value: number, one: string, many = `${one}s`): string => `${value} ${value === 1 ? one : many}`

const percent = (share: number): string => `${Math.round(share * 100)}%`

// Work that brings money -----------------------------------------------------------------

/** What their right and wrong calls are about. The first job that fits counts. */
const HIT_LABELS = [
  { task: 'trade', label: 'Trades that made money', result: 'Closed and open trades' },
  { task: 'advise', label: 'Trades they helped with that made money', result: 'Part in closed trades' },
  { task: 'backTraders', label: 'Trades where their split paid off', result: 'Result of the split' },
  { task: 'limitRisk', label: 'Trades they stopped that would have lost money', result: 'Result of stopping trades' },
  { task: 'makeDeals', label: 'Deals that made money', result: 'Closed and open deals' },
  { task: 'tuneRules', label: 'Orders they held back that would have lost money', result: 'More money at work, cheaper trades and orders held back' },
  { task: 'findClients', label: 'Clients who paid', result: 'Pay of clients, less the wages of your traders meanwhile' },
] as const

const findHitLabel = (member: StaffMember) => HIT_LABELS.find(({ task }) => canDo(member, task))

/** Somebody with money of their own who would be worth it with as much money as they handle well. */
function hasTooLittleMoney(state: GameState, member: StaffMember, { brought, paid }: WorkReport['recent']): boolean {
  const isDealmaker = canDo(member, 'makeDeals')
  if (!isDealmaker && !canDo(member, 'trade')) return false
  const account = getAccount(state, member.accountId)
  const money = isDealmaker ? account && getInvestable(state, account).purse : getTraderBudget(state, member)
  if (!money) return false
  const { limit, handles } = money
  if (limit <= 0 || limit >= handles * REPORT_SMALL_FIRM) return false
  return (brought * handles) / limit >= paid
}

function judgeMoney(state: GameState, member: StaffMember, report: WorkReport): Verdict {
  const { recent } = report
  const { brought, paid, days } = recent
  if (findJobOf(state, member.id)) return say('Works for a client', 'muted', 'What the client pays is on the Clients page.')
  if (days < REPORT_MIN_DAYS || (report.right + report.wrong < MIN_REPORT_CALLS && !canDo(member, 'runMachines'))) {
    return say('Too early to say', 'muted', 'A few results more, and it will show.')
  }
  const isFund = member.accountId === FUND_ID
  const trades = brought - recent.dividends
  // The pay of a good dividend payer hides bad trading, and the other way round.
  const split = recent.dividends > 0 && brought >= paid && trades < paid
    ? trades < 0 ? 'Dividends carry it: the trades alone lose money.' : 'Only together with dividends. The trades alone bring less than the wage.'
    : null
  const reason = split ?? (isFund
    ? 'This money belongs to the investors of your fund.'
    : canDo(member, 'backTraders') ? 'Your traders made this money. It is the part they owe to the split, and lessons come on top.'
    : canDo(member, 'findClients') ? 'Clients they picked traders for count in full, and yours only with what they got on top.' : null)
  if (brought < 0) return say('Loses money lately', 'down', reason)
  if (brought >= paid * REPORT_GREAT) return say('Worth far more than their wage', 'up', reason)
  if (brought >= paid) return say('Worth their wage', 'up', reason)
  return hasTooLittleMoney(state, member, recent)
    ? say('Too expensive for your size', 'warn', 'With more money to work with, they would earn their wage.')
    : say('Brings less than their wage', 'warn', reason)
}

function toCall(state: GameState, call: WorkCall | null): CallView | null {
  if (!call) return null
  return {
    ticker: getAssetLabel(state, call.assetId).ticker,
    money: call.money,
    daysAgo: (state.tick - call.tick) / TICKS_PER_DAY,
  }
}

function getRiskFacts(state: GameState, { id, accountId }: StaffMember): ReportView['facts'] {
  const tickers = state.risk.stops
    .filter((stop) => stop.accountId === accountId)
    .map(({ assetId }) => getAssetLabel(state, assetId).ticker)
  return [
    { label: 'Orders refused', value: String(state.risk.refused[id] ?? 0) },
    { label: 'Nobody may buy now', value: tickers.join(', ') || 'Nothing' },
  ]
}

function getLeaderFacts(state: GameState, { accountId }: StaffMember): ReportView['facts'] {
  const traders = getDeskTraders(state, accountId)
  const backed = traders.filter((trader) => getBacking(state, trader))
  const lessons = traders.reduce((sum, trader) => sum + getCoachingOf(state, trader) - 1, 0) / Math.max(1, traders.length)
  return [
    { label: 'Traders they back now', value: `${backed.length} of ${traders.length}` },
    { label: 'Your traders learn faster', value: `+${percent(lessons)}` },
  ]
}

function getDealFacts({ deals: { talks, held, results } }: GameState): ReportView['facts'] {
  const paid = results.reduce((sum, deal) => sum + deal.paid, 0)
  const earned = results.reduce((sum, { profit }) => sum + profit, 0)
  return [
    { label: 'Talks and deals now', value: `${talks.length} and ${held.length}` },
    ...(paid > 0 ? [{ label: 'Gain of the last deals', value: percent(earned / paid) }] : []),
  ]
}

function getClientFacts(state: GameState, manager: StaffMember): ReportView['facts'] {
  const allowed = state.staff.filter(({ mandate }) => mandate.serves).length
  return [
    { label: 'Clients pay more', value: `+${percent(getDeal(manager) - 1)}` },
    { label: 'Money that new clients bring', value: `${percent(getClientSize(manager))} of the usual` },
    { label: 'Traders they may send', value: allowed > 0 ? String(allowed) : 'Nobody yet. Pick them on the Clients page' },
  ]
}

/** Dollars per minute, from a sum over these days. */
const perMinute = (sum: number, days: number): number => (days > 0 ? (sum / days) * (60 / (TICKS_PER_DAY * TICK_DT)) : 0)

function getMoneyReport(state: GameState, member: StaffMember, report: WorkReport, { label, result }: (typeof HIT_LABELS)[number]): ReportView {
  const { recent, right, wrong } = report
  return {
    ...judgeMoney(state, member, report),
    lately:
      recent.days >= REPORT_MIN_DAYS
        ? { brought: perMinute(recent.brought, recent.days), dividends: perMinute(recent.dividends, recent.days), paid: perMinute(recent.paid, recent.days) }
        : null,
    total: { label: result, brought: getBrought(state, member), paid: member.record.salary, other: report.saved },
    hits: right + wrong > 0 ? { label, right, total: right + wrong } : null,
    best: toCall(state, report.best),
    worst: toCall(state, report.worst),
    facts: [
      ...(canDo(member, 'limitRisk') ? getRiskFacts(state, member) : []),
      ...(canDo(member, 'makeDeals') ? getDealFacts(state) : []),
      ...(canDo(member, 'runMachines') ? getEngineerFacts(state) : []),
      ...(canDo(member, 'findClients') ? getClientFacts(state, member) : []),
      ...(canDo(member, 'coachTraders') ? getLeaderFacts(state, member) : []),
    ],
  }
}

// Work that no money can measure ---------------------------------------------------------

const withoutMoney = (verdict: Verdict, facts: ReportView['facts']): ReportView => ({
  ...verdict,
  lately: null,
  total: null,
  hits: null,
  best: null,
  worst: null,
  facts,
})

function reportOnOffice(state: GameState): ReportView {
  const { cleanliness, cleaners } = state.office.housekeeping
  const { slowerBurnout, morale } = getCleaningGain(state)
  const isUseful = Math.round(slowerBurnout * 100) > 0
  const pairs = state.office.seats.length
  return withoutMoney(
    isUseful
      ? say(`Your team tires ${percent(slowerBurnout)} slower`, 'up')
      : say('Little to do yet', 'warn', 'A small team keeps the office clean without help.'),
    [
      { label: 'Office is clean', value: percent(cleanliness) },
      { label: 'Morale thanks to them', value: `${morale >= 0 ? '+' : '-'}${percent(Math.abs(morale))}` },
      ...(isFeatureOn('seating') ? [{ label: 'Neighbours who help each other', value: count(pairs, 'pair') }] : []),
      { label: 'Cleaners', value: `${cleaners}, for $${Math.round(getCleaningCosts(state)).toLocaleString('en-US')} a minute` },
    ],
  )
}

function reportOnPeople(state: GameState, member: StaffMember, { found }: WorkReport): ReportView {
  const invited = state.staff.filter(({ id }) => state.staffReports.invited[id] === member.id)
  const opinions = Object.values(state.insight.opinions).filter(({ by }) => by === member.name).length
  const isUseful = found > 0 || invited.length > 0
  return withoutMoney(
    isUseful
      ? say(
          [
            ...(found > 0 ? [`Found out ${count(found, 'hidden side')}`] : []),
            ...(invited.length > 0 ? [`${found > 0 ? 'brought' : 'Brought'} you ${count(invited.length, 'colleague')}`] : []),
          ].join(' and '),
          'up',
        )
      : say('Nothing found out yet', 'muted', 'They talk to one person at a time.'),
    [
      { label: 'Hidden sides found out', value: String(found) },
      { label: 'People with an opinion about them', value: String(opinions) },
      { label: 'Invited by them and hired by you', value: String(invited.length) },
    ],
  )
}

/** Posts where only the best person at work counts. */
const POSTS = [
  { task: 'limitRisk', find: getRiskOfficer },
  { task: 'backTraders', find: getDeskLeader },
  { task: 'runOffice', find: getOfficeManager },
  { task: 'makeDeals', find: getDealmaker },
  { task: 'runMachines', find: getEngineer },
  { task: 'findClients', find: getClientManager },
  { task: 'meetPeople', find: getHrManager },
] as const

const isReplaced = (state: GameState, member: StaffMember): boolean =>
  POSTS.some(({ task, find }) => {
    const holder = canDo(member, task) ? find(state, member.accountId) : undefined
    return holder !== undefined && holder.id !== member.id
  })

/** Null while the reports are switched off, or for somebody who has not worked a day yet. */
export function getReportView(state: GameState, member: StaffMember): ReportView | null {
  const report = state.staffReports.people[member.id]
  if (!report || !isFeatureOn('reportCards') || !getAccount(state, member.accountId)) return null
  const hits = findHitLabel(member)
  let view: ReportView | null = null
  if (hits) view = getMoneyReport(state, member, report, hits)
  else if (canDo(member, 'runOffice')) view = reportOnOffice(state)
  else if (canDo(member, 'meetPeople')) view = reportOnPeople(state, member, report)
  if (!view) return null
  // Two people for one post are the first thing to know.
  if (isWorking(member) && isReplaced(state, member)) {
    return { ...view, ...say('Not needed now', 'warn', 'A better colleague does this job already.') }
  }
  return view
}

