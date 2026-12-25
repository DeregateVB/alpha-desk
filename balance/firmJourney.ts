import { DAYS_PER_YEAR, MAX_SKILL, TICKS_PER_DAY } from '../src/data/config'
import { SWITCHED_OFF } from '../src/data/features'
import type { SkillCurve } from '../src/data/skillCurves'
import { INTERNS } from '../src/data/traders'
import { FIRM_ID } from '../src/engine/accounts'
import { runCourses } from '../src/engine/courses'
import { readCurve } from '../src/engine/curve'
import { getLessonShare } from '../src/engine/experience'
import { getHandledMoney } from '../src/engine/handledMoney'
import { getModifiers } from '../src/engine/modifiers'
import { getOfficeTier } from '../src/engine/office'
import { updateRecruits } from '../src/engine/recruits'
import { learnAtWork } from '../src/engine/staff'
import { getEffectiveness } from '../src/engine/staffMember'
import { canDo } from '../src/engine/staffTasks'
import { setSwitchedOff } from '../src/engine/switches'
import { getUpkeepBreakdown } from '../src/engine/upkeep'
import type { GameState } from '../src/types/game'
import { dollars } from './format'
import { hireLike } from './grades'
import { DAYS_PER_HOUR, LOOKS_EVERY, LOOKS_FOR, REPORT_HOURS } from './journey'
import { buyGear, fillPosts, hirePeople, improveTeam, looksIn, moveOffice, takeCourses, withHabits } from './players'
import { startGame, unwrap, withCash } from './setups'
import { mean } from './statistics'
import { TEST_PLAYERS } from './testPlayers'
import type { Player } from './types'

/**
 * The same as `journey.ts` for the trading firm. Traders need the whole market, which would take
 * hours to compute, so what they earn is not played but looked up in `RETURNS`. Clients, the fund
 * and hidden gems are left out. Good for the shape of hundreds of hours, not for exact questions.
 */

/**
 * What a trader earns per year on the money they invest, by skill. Measured on 2026-12-25 with
 * 112 traders in 4 games, 21 minutes each. Measure again when the desk changes.
 */
export const FIRM_RETURNS: SkillCurve = [[1, 0], [20, 0.09], [35, 0.15], [50, 0.18], [62, 0.19], [85, 0.3], [99, 0.34]]
/** Part of the time at work, and part of the money they handle that is in shares. Rough. */
const AT_WORK = 0.85
const INVESTED = 0.85
/** An analyst for every few traders helps by about this much. Rough. */
const ANALYST_HELP = 0.1
/** XP a second from what happens at work, before `getLessonShare`. Seen in the stations on 2026-12-25. Rough. */
const WORK_LESSONS: SkillCurve = [[1, 0.3], [10, 0.4], [20, 1.2], [50, 5], [99, 9]]
/** Market days in one go. People learn slowly enough. */
const STEP_DAYS = 10

const usualPlayer = looksIn(
  withHabits(moveOffice(0.8), hirePeople(0.25), improveTeam(10, 0.05), takeCourses(0.1), buyGear(0.1), fillPosts(5, 0.05)),
  LOOKS_EVERY,
  LOOKS_FOR,
)

/** Money that the player cannot spend, because it is in shares. Without it, young firms move too early and go broke. */
function getInvested(state: GameState): number {
  const { bookLimitMult } = getModifiers(state)
  const handled = state.staff
    .filter((member) => canDo(member, 'trade'))
    .reduce((sum, trader) => sum + getHandledMoney(trader) * bookLimitMult, 0)
  return INVESTED * Math.min(handled, state.accounts.firm.cash)
}

const addCash = (state: GameState, amount: number): GameState =>
  withCash(state, state.accounts.firm.cash + amount)

/** What all traders together bring per market day. Each takes what they handle, as long as there is money. */
function getIncome(state: GameState): number {
  const { staff, accounts } = state
  const analysts = staff.filter((member) => canDo(member, 'advise')).length
  let free = accounts.firm.cash
  let income = 0
  const { bookLimitMult } = getModifiers(state)
  for (const trader of staff.filter((member) => canDo(member, 'trade'))) {
    const money = Math.min(free, getHandledMoney(trader) * bookLimitMult)
    free -= money
    income += (money * readCurve(FIRM_RETURNS, getEffectiveness(trader) * MAX_SKILL)) / DAYS_PER_YEAR
  }
  return income * AT_WORK * INVESTED * (1 + ANALYST_HELP * Math.min(1, analysts / 2))
}

/** The fast way leaves out the trades that teach people, so it adds about what they bring. */
const learnFromTrades = (state: GameState, seconds: number): GameState => ({
  ...state,
  staff: state.staff.map((member) =>
    canDo(member, 'trade') || canDo(member, 'advise')
      ? { ...member, xp: member.xp + seconds * readCurve(WORK_LESSONS, member.level) * getLessonShare(member.level) }
      : member),
})

const describeTeam = ({ staff }: GameState): string => {
  const levels = staff.map(({ level }) => level).sort((a, b) => b - a)
  return `${levels.length} (${levels[0] ?? 0} to ${levels.at(-1) ?? 0})`
}

/** A new firm with its first intern. */
export const startFirm = (seed: number): GameState => unwrap(hireLike(startGame(seed), INTERNS[seed % INTERNS.length]?.id ?? ''))

/** Plays this many hours in seconds. `watch` sees the firm after every step, with what it earns per market day. */
export function growFirm(
  start: GameState,
  hours: number,
  player: Player = usualPlayer,
  watch?: (state: GameState, day: number, income: number) => void,
): GameState {
  let state = start
  for (let day = STEP_DAYS; day <= hours * DAYS_PER_HOUR; day += STEP_DAYS) {
    const invested = getInvested(state)
    state = addCash(player(addCash({ ...state, tick: state.tick + STEP_DAYS * TICKS_PER_DAY }, -invested)), invested)
    const mods = getModifiers(state)
    state = learnAtWork(learnFromTrades(state, STEP_DAYS * AT_WORK), STEP_DAYS * AT_WORK, 0, mods)
    state = updateRecruits(runCourses(state))
    const income = getIncome(state)
    const costs = getUpkeepBreakdown(state, FIRM_ID).total
    const cash = Math.max(0, state.accounts.firm.cash + STEP_DAYS * (income - costs / 60))
    state = withCash(state, cash)
    watch?.(state, day, income)
  }
  return state
}

export function playFirmJourney(hours: number, off: readonly string[] = [], seed = 1): string {
  setSwitchedOff([...SWITCHED_OFF, ...off])
  const rows: string[][] = []
  growFirm(startFirm(seed), hours, usualPlayer, (state, day, income) => {
    if (!REPORT_HOURS.includes(day / DAYS_PER_HOUR)) return
    const costs = getUpkeepBreakdown(state, FIRM_ID).total
    rows.push([`${day / DAYS_PER_HOUR}`, dollars(state.accounts.firm.cash), dollars(income * 60), dollars(costs), getOfficeTier(state).name, describeTeam(state)])
  })
  const head = ['Hours', 'Money', 'Earned per minute', 'Costs per minute', 'Office', 'People (levels)']
  const table = [head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`)
  return ['## The trading firm', '', ...table, ''].join('\n')
}

const PLAYERS_HOURS = [5, 15, 50, 100, 200, 500]
const FIRMS = 3

/** How far each test player gets, on average over a few firms. What they do on the market is not in it. */
export function playPlayersJourney(hours: number, off: readonly string[] = []): string {
  setSwitchedOff([...SWITCHED_OFF, ...off])
  const shown = PLAYERS_HOURS.filter((hour) => hour <= hours)
  const rows = TEST_PLAYERS.map(({ name, play }) => {
    const reached = new Map<number, GameState[]>(shown.map((hour) => [hour, []]))
    for (let seed = 1; seed <= FIRMS; seed++) {
      growFirm(startFirm(seed), hours, play, (state, day) => reached.get(day / DAYS_PER_HOUR)?.push(state))
    }
    return [name, ...[...reached.values()].map((states) =>
      `${dollars(median(states.map(({ accounts }) => accounts.firm.cash)))}, ${median(states.map(({ staff }) => staff.length))} people, level ${Math.round(mean(states.flatMap(({ staff }) => staff.map(({ level }) => level))))}`)]
  })
  const head = ['The usual firm of three', ...shown.map((hour) => `${hour} hours`)]
  return ['## Three players of the trading firm', '', ...[head, head.map(() => '---'), ...rows].map((row) => `| ${row.join(' | ')} |`), ''].join('\n')
}

const median = (values: readonly number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
