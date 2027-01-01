import { DESK_HORIZON_DAYS, REPORT_MEMORY_DAYS, TICKS_PER_DAY } from '../data/config'
import type { AssetId, GameState, StaffReportsState, StaffMember, WaitingCall, WorkCall, WorkReport } from '../types/game'
import { getPositions } from './positions'
import { findJobOf } from './clients'
import { isFeatureOn } from './switches'

/**
 * What the people of the firm bring, counted from what really happened. Nothing here changes
 * the game, and nothing is made up: a trade that never happened counts by what the price did
 * afterwards. `staffReportView.ts` puts it into words.
 */

export const createStaffReports = (): StaffReportsState => ({ waiting: [], people: {}, invited: {} })

const createReport = (accountId: string): WorkReport => ({
  saved: 0,
  right: 0,
  wrong: 0,
  best: null,
  worst: null,
  found: 0,
  recent: { brought: 0, dividends: 0, paid: 0, days: 0 },
  seen: { accountId, brought: 0, dividends: 0, paid: 0 },
})

// What they brought ----------------------------------------------------------------------

/** What the open trades of a trader would bring now. 0 for everybody else. */
export const getOpenResult = (state: Pick<GameState, 'desk' | 'assets'>, member: StaffMember): number =>
  getPositions(state, member).reduce(
    (sum, { assetId, shares, costBasis }) => sum + shares * (state.assets[assetId]?.price ?? 0) - costBasis,
    0,
  )

/** What somebody brought with trades and other work, before their wage and without the dividends. */
export const getTradeResult = (state: Pick<GameState, 'desk' | 'assets' | 'staffReports'>, member: StaffMember): number =>
  member.record.grossAlpha -
  member.record.tradingCosts +
  (state.staffReports.people[member.id]?.saved ?? 0) +
  getOpenResult(state, member)

/**
 * Dividends of their trades that were paid out while they looked after them, after the yearly costs of funds.
 * `dividends.ts` counts them. They are not in the trade result: a dividend that bought more shares raised what
 * those shares cost by the same amount, so nothing counts twice.
 */
export const getDividendsOf = ({ record }: Pick<StaffMember, 'record'>): number => record.dividends ?? 0

/** Everything that somebody brought so far, before their wage. */
export const getBrought = (state: Pick<GameState, 'desk' | 'assets' | 'staffReports'>, member: StaffMember): number =>
  getTradeResult(state, member) + getDividendsOf(member)

// Noting it ------------------------------------------------------------------------------

function change(state: GameState, personId: string, edit: (report: WorkReport) => WorkReport): GameState {
  const member = state.staff.find(({ id }) => id === personId)
  if (!member || !isFeatureOn('reportCards')) return state
  const before = state.staffReports.people[personId] ?? startReport(state, member)
  return { ...state, staffReports: { ...state.staffReports, people: { ...state.staffReports.people, [personId]: edit(before) } } }
}

/** Counts from now on, so that somebody from an older save does not bring all of it at once. */
const startReport = (state: GameState, member: StaffMember): WorkReport => ({
  ...createReport(member.accountId),
  seen: look(state, member),
})

/** The counts of somebody as they are now. The next day shows what came on top. */
const look = (state: GameState, member: StaffMember): WorkReport['seen'] => ({
  accountId: member.accountId,
  brought: getBrought(state, member),
  dividends: getDividendsOf(member),
  paid: member.record.salary,
})

/** The result of one thing that somebody did, such as a trade. */
export function noteCall(state: GameState, personId: string, assetId: AssetId, money: number): GameState {
  const call: WorkCall = { assetId, money, tick: state.tick }
  return change(state, personId, (report) => ({
    ...report,
    right: report.right + (money > 0 ? 1 : 0),
    wrong: report.wrong + (money > 0 ? 0 : 1),
    best: money > (report.best?.money ?? 0) ? call : report.best,
    worst: money < (report.worst?.money ?? 0) ? call : report.worst,
  }))
}

/** Money that somebody brought through the work of another one, whose own result stays as it is. */
export const notePart = (state: GameState, personId: string, assetId: AssetId, money: number): GameState =>
  change(noteCall(state, personId, assetId, money), personId, (report) => ({ ...report, saved: report.saved + money }))

/** Money that somebody brought with work that is no trade, such as a client who paid. */
export const noteResult = (state: GameState, personId: string, isRight: boolean, money: number): GameState =>
  change(state, personId, (report) => ({
    ...report,
    saved: report.saved + money,
    right: report.right + (isRight ? 1 : 0),
    wrong: report.wrong + (isRight ? 0 : 1),
  }))

/** Money that somebody saves all the time, without a single call that was right or wrong. */
export const noteMoney = (state: GameState, personId: string, money: number): GameState =>
  change(state, personId, (report) => ({ ...report, saved: report.saved + money }))

/** Somebody kept the firm out of a trade. What the price does next shows whether they were right. */
export function watchCall(state: GameState, call: Omit<WaitingCall, 'price' | 'endsTick'>): GameState {
  const price = state.assets[call.assetId]?.price ?? 0
  // Traders ask again and again, which is still one trade.
  const isKnown = state.staffReports.waiting.some(
    ({ personId, accountId, assetId, side }) =>
      personId === call.personId && accountId === call.accountId && assetId === call.assetId && side === call.side,
  )
  if (isKnown || price <= 0 || !isFeatureOn('reportCards')) return state
  const waiting = { ...call, price, endsTick: state.tick + DESK_HORIZON_DAYS * TICKS_PER_DAY }
  return { ...state, staffReports: { ...state.staffReports, waiting: [...state.staffReports.waiting, waiting] } }
}

/** Somebody found out what a person hides. */
export const noteFound = (state: GameState, personId: string, count: number): GameState =>
  count > 0 ? change(state, personId, (report) => ({ ...report, found: report.found + count })) : state

export const noteInvited = (state: GameState, recruitId: string, inviterId: string): GameState =>
  isFeatureOn('reportCards')
    ? { ...state, staffReports: { ...state.staffReports, invited: { ...state.staffReports.invited, [recruitId]: inviterId } } }
    : state

// Each day -------------------------------------------------------------------------------

/** What it saved that a trade did not happen. */
export function getSaved({ assetId, side, price, amount, costs }: WaitingCall, state: Pick<GameState, 'assets'>): number {
  // A company that is gone has fallen all the way.
  const move = (state.assets[assetId]?.price ?? 0) / price - 1
  return side * move * amount + costs
}

function settleCalls(state: GameState): GameState {
  const over = state.staffReports.waiting.filter(({ endsTick }) => endsTick <= state.tick)
  if (over.length === 0) return state
  const waiting = state.staffReports.waiting.filter((call) => !over.includes(call))
  return over.reduce((next, call) => {
    const money = getSaved(call, next)
    return notePart(next, call.personId, call.assetId, money)
  }, { ...state, staffReports: { ...state.staffReports, waiting } })
}

/** Older days count less and less, so that the report follows how somebody works now. */
function addDay(state: GameState, member: StaffMember): WorkReport {
  const report = state.staffReports.people[member.id] ?? startReport(state, member)
  const { recent, seen } = report
  // The money of a client is not the firm's, and their own trades wait.
  if (findJobOf(state, member.id)) {
    return { ...report, seen: { ...seen, accountId: member.accountId, paid: member.record.salary } }
  }
  const now = look(state, member)
  // With another account they start with other trades, which is neither a gain nor a loss.
  if (seen.accountId !== member.accountId) return { ...report, seen: now }
  const keep = 1 - 1 / REPORT_MEMORY_DAYS
  return {
    ...report,
    recent: {
      brought: recent.brought * keep + now.brought - seen.brought,
      dividends: recent.dividends * keep + now.dividends - seen.dividends,
      paid: recent.paid * keep + now.paid - seen.paid,
      days: recent.days * keep + 1,
    },
    seen: now,
  }
}

/** Once per market day, after everything else. */
export function updateStaffReports(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const next = settleCalls(state)
  const here = new Set([...next.staff, ...next.recruits.pool.map(({ person }) => person)].map(({ id }) => id))
  return {
    ...next,
    staffReports: {
      waiting: next.staffReports.waiting,
      people: Object.fromEntries(next.staff.map((member) => [member.id, addDay(next, member)])),
      invited: Object.fromEntries(Object.entries(next.staffReports.invited).filter(([id]) => here.has(id))),
    },
  }
}
