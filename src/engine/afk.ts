import {
  AFK_BRIEFING_SECONDS,
  AFK_EARNING_SHARE,
  AFK_LEARNING_SHARE,
  AFK_PACE_DAYS,
  SECONDS_PER_YEAR,
  TICK_DT,
  TICKS_PER_DAY,
} from '../data/config'
import type {
  AccountId,
  AfkRun,
  AfkState,
  CompanyId,
  CompanyState,
  GameModifiers,
  GameState,
  StaffMember,
} from '../types/game'
import { FIRM_ID, getAccount, isClientAccount, isTeamAccount, setAccount } from './accounts'
import { getEarned } from './briefing'
import { getResults } from './company'
import { getNetYield } from './dividends'
import { countLines, perDay } from './factory'
import { withoutAnswer } from './eventChoices'
import { getAverageFees } from './fund'
import { workTogether } from './insight'
import { record } from './journal'
import { gainExperience } from './keyPeople'
import { getMarket } from './listings'
import { learnInTeam } from './management'
import { getModifiers } from './modifiers'
import { getStartupFlow } from './startup'
import { getSalary } from './person'
import { learnFields } from './knowledge'
import { learnAtWork } from './staff'
import { isWorking } from './staffMember'
import { getUpkeepBreakdown } from './upkeep'
import { whenOn } from './switches'

/**
 * AFK mode: the player is away while the game stays open. `state.tick` stands still, and
 * so does everything that waits for it: the market, other companies, contracts and events.
 * So nothing bad can happen, and a new system is safe without any code here. What goes on
 * anyway is one entry in `AFK_STEPS`.
 */

const SECONDS_PER_DAY = TICKS_PER_DAY * TICK_DT

export const createAfk = (): AfkState => ({ run: null, pace: {} })

// What people earn -----------------------------------------------------------------------

/**
 * A stage of the normal game. Once per market day it remembers what each person earns
 * lately. One lucky trade must not count for a whole night, so this moves slowly.
 */
export function trackPace(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const pace = Object.fromEntries(
    state.staff.map((member) => [member.id, getNextPace(member, state.afk.pace[member.id])]),
  )
  return { ...state, afk: { ...state.afk, pace } }
}

function getNextPace(member: StaffMember, before: AfkState['pace'][string] | undefined) {
  const { accountId } = member
  const total = getEarned(member)
  if (!before) {
    // Someone from an older save has worked for a while already. Their wages tell how long.
    const salary = getSalary(member)
    const days = salary > 0 ? (member.record.salary / salary) * (60 / SECONDS_PER_DAY) : 0
    return { accountId, total, perDay: total / Math.max(AFK_PACE_DAYS, days) }
  }
  // On loan to a client, their own trades wait. They pick up where they left.
  if (isClientAccount(accountId)) return { ...before, total }
  // With the money of another account they start again.
  if (before.accountId !== accountId) return { accountId, total, perDay: 0 }
  const change = (total - before.total - before.perDay) / AFK_PACE_DAYS
  return { accountId, total, perDay: before.perDay + change }
}

// Income ---------------------------------------------------------------------------------

/** Dollars per market day for some accounts, before the AFK share. Costs are below 0. */
type AfkSource = (state: GameState, mods: GameModifiers) => Record<AccountId, number>

/** Nobody makes bad trades while the player is away, so a loss counts as nothing. */
const fromPeople: AfkSource = (state) => ({
  [FIRM_ID]: state.staff
    .filter((member) => member.accountId === FIRM_ID && isWorking(member))
    .reduce((sum, { id }) => sum + Math.max(0, state.afk.pace[id]?.perDay ?? 0), 0),
})

/** Extra teams earn for the firm. What is left after their own costs counts, and never a loss. */
const fromTeams: AfkSource = (state) => ({
  [FIRM_ID]: Object.keys(state.accounts).filter(isTeamAccount).reduce((sum, accountId) => {
    const earned = state.staff
      .filter((member) => member.accountId === accountId && isWorking(member))
      .reduce((all, { id }) => all + Math.max(0, state.afk.pace[id]?.perDay ?? 0), 0)
    return sum + Math.max(0, earned - (getUpkeepBreakdown(state, accountId).total * SECONDS_PER_DAY) / 60)
  }, 0),
})

const fromDividends: AfkSource = (state, mods) => {
  const { holdings } = state.accounts.firm
  const annual = getMarket(state).assets.reduce((sum, def) => {
    const shares = holdings[def.id]?.shares ?? 0
    return sum + shares * (state.assets[def.id]?.price ?? 0) * getNetYield(def, mods)
  }, 0)
  return { [FIRM_ID]: (annual * SECONDS_PER_DAY) / SECONDS_PER_YEAR }
}

/** The fund itself stands still. Its investors go on paying what they usually pay. */
const fromFund: AfkSource = (state) => ({ [FIRM_ID]: getAverageFees(state) })

const fromCompanies: AfkSource = (state) =>
  Object.fromEntries(
    Object.keys(state.accounts).flatMap((id) => {
      const company = Object.hasOwn(state.companies, id) ? state.companies[id] : undefined
      return company ? [[id, perDay(getResults(state, withoutAnswer(company)).profitAnnual)]] : []
    }),
  )

const fromCosts: AfkSource = (state) => ({
  [FIRM_ID]: -(getUpkeepBreakdown(state, FIRM_ID).total * SECONDS_PER_DAY) / 60,
})

const fromStartup: AfkSource = ({ startup }) =>
  startup ? { [startup.accountId]: (getStartupFlow(startup).profit * SECONDS_PER_DAY) / 60 } : {}

/** Append one for a new way to earn money. */
const AFK_SOURCES: readonly AfkSource[] = [
  fromPeople,
  whenOn('teams', fromTeams, () => ({})),
  fromDividends,
  whenOn('hedgeFund', fromFund, () => ({})),
  whenOn('ownCompany', fromCompanies, () => ({})),
  whenOn('startup', fromStartup, () => ({})),
  fromCosts,
]

/** What each account gets per market day in AFK mode. Never below 0. */
export function getAfkIncome(state: GameState, mods = getModifiers(state)): Record<AccountId, number> {
  const income: Record<AccountId, number> = {}
  for (const source of AFK_SOURCES) {
    for (const [id, amount] of Object.entries(source(state, mods))) {
      income[id] = (income[id] ?? 0) + amount
    }
  }
  for (const [id, amount] of Object.entries(income)) {
    income[id] = Math.max(0, amount) * AFK_EARNING_SHARE
  }
  return income
}

// What goes on ---------------------------------------------------------------------------

/** One market day in AFK mode. */
type AfkStep = (state: GameState, run: AfkRun, mods: GameModifiers) => GameState

const earn: AfkStep = (state, run, mods) => {
  const earned = { ...run.earned }
  let next = state
  for (const [id, amount] of Object.entries(getAfkIncome(state, mods))) {
    const account = getAccount(next, id)
    if (!account || amount <= 0) continue
    next = setAccount(next, { ...account, cash: account.cash + amount })
    earned[id] = (earned[id] ?? 0) + amount
  }
  return { ...next, afk: { ...next.afk, run: { ...run, earned } } }
}

const learnStaff: AfkStep = (state, _run, mods) =>
  learnAtWork(state, SECONDS_PER_DAY * AFK_LEARNING_SHARE, SECONDS_PER_DAY, mods)

/** Changes every company that `change` does not leave alone. */
function changeCompanies(
  state: GameState,
  change: (company: CompanyState) => CompanyState,
): GameState {
  const changed: Record<CompanyId, CompanyState> = {}
  for (const [id, company] of Object.entries(state.companies)) {
    const next = change(company)
    if (next !== company) changed[id] = next
  }
  return { ...state, companies: { ...state.companies, ...changed } }
}

const learnInCompanies: AfkStep = (state) =>
  changeCompanies(state, (company) => {
    if (company.management) return learnInTeam(company, AFK_LEARNING_SHARE)
    if (!company.factory || countLines(company.factory) === 0) return company
    return { ...company, factory: gainExperience(company.factory, AFK_LEARNING_SHARE) }
  })

/**
 * Permits and lines come closer, but they never arrive before the player is back. The
 * normal stages finish them on the next day.
 */
const build: AfkStep = (state) => {
  const nextDay = (Math.floor(state.tick / TICKS_PER_DAY) + 1) * TICKS_PER_DAY
  const comeCloser = (tick: number) =>
    tick > nextDay ? Math.max(nextDay, tick - TICKS_PER_DAY) : tick
  return changeCompanies(state, (company) => {
    const { factory, claims } = company
    if (!factory && !claims) return company
    return {
      ...company,
      ...(factory && {
        factory: {
          ...factory,
          sites: factory.sites.map((site) => ({
            ...site,
            permitTick: comeCloser(site.permitTick),
            ...(site.sections && { sections: site.sections.map(comeCloser) }),
            building: site.building.map(comeCloser),
          })),
        },
      }),
      ...(claims && {
        claims: claims.map((claim) => ({ ...claim, permitTick: comeCloser(claim.permitTick) })),
      }),
    }
  })
}

/** Everything else stands still. */
const AFK_STEPS: readonly AfkStep[] = [earn, learnStaff, learnFields, learnInCompanies, workTogether, build]

/** Takes the place of all normal stages while the player is away. */
export function runAfkTick(state: GameState, run: AfkRun, dt: number): GameState {
  const ticks = run.ticks + 1
  const seconds = run.seconds + dt / Math.max(1, state.speed)
  const next: GameState = { ...state, afk: { ...state.afk, run: { ...run, ticks, seconds } } }
  if (ticks % TICKS_PER_DAY !== 0) return next
  const mods = getModifiers(next)
  return AFK_STEPS.reduce((s, step) => (s.afk.run ? step(s, s.afk.run, mods) : s), next)
}

// Start and end --------------------------------------------------------------------------

/** A paused game goes on, or nothing would be earned. */
export const beginAfk = (state: GameState): GameState => ({
  ...state,
  speed: state.speed === 0 ? 1 : state.speed,
  afk: { ...state.afk, run: { ticks: 0, seconds: 0, earned: {} } },
})

/** The normal game goes on. After more than a moment, the briefing says what happened. */
export function finishAfk(state: GameState, run: AfkRun): GameState {
  const next: GameState = { ...state, afk: { ...state.afk, run: null } }
  if (run.seconds < AFK_BRIEFING_SECONDS) return next
  const label = `AFK for ${formatDuration(run.seconds)}: ${getEarnedText(state, run)}`
  return {
    ...record(next, { kind: 'afk', subjectId: 'afk', label }),
    briefing: { ...next.briefing, isOpen: true },
  }
}

function getEarnedText(state: GameState, { earned }: AfkRun): string {
  const parts = Object.entries(earned).flatMap(([id, amount]) => {
    const account = getAccount(state, id)
    return account && amount >= 1
      ? [`${account.name} earned $${Math.round(amount).toLocaleString('en-US')}`]
      : []
  })
  return parts.length > 0 ? parts.join(', ') : 'nothing was lost'
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 1) return `${Math.floor(seconds)} s`
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

// View -----------------------------------------------------------------------------------

export interface AfkView {
  duration: string
  accounts: { id: AccountId; name: string; earned: number; perMinute: number }[]
  earningShare: number
  learningShare: number
}

/** Null while the player is here. */
export function getAfkView(state: GameState): AfkView | null {
  const { run } = state.afk
  if (!run) return null
  const income = getAfkIncome(state)
  return {
    duration: formatDuration(run.seconds),
    accounts: Object.entries(income).flatMap(([id, amount]) => {
      const name = getAccount(state, id)?.name
      const perMinute = (amount * 60) / SECONDS_PER_DAY
      return name ? [{ id, name, earned: run.earned[id] ?? 0, perMinute }] : []
    }),
    earningShare: AFK_EARNING_SHARE,
    learningShare: AFK_LEARNING_SHARE,
  }
}
