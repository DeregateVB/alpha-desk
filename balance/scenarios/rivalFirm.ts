import { CHIEF_REVIEW_DAYS, TICK_DT, TICKS_PER_DAY } from '../../src/data/config'
import { changeRival, getRivalWorth } from '../../src/engine/rivals'
import { runRivals } from '../../src/engine/rivalStage'
import { getBestSkill } from '../../src/engine/teams'
import type { GameState, Rival, StaffMember } from '../../src/types/game'
import { getWorth } from '../measures'
import { createAt } from '../stations'
import { getTestPlayer } from '../testPlayers'
import type { Measure, Scenario, Variant } from '../types'

/** Enough for the largest office that a founder wants, with all gear and courses that they think of. */
const LOOKS = 60
const RICH = 20_000_000
const GROWN_LEVEL = 99
const HOURS = [50, 100, 200] as const

/** Everybody next door has learned all that they ever can. */
function grow({ study: _study, ...member }: StaffMember): StaffMember {
  const best = member.potential?.limit ?? getBestSkill(member)
  return { ...member, level: GROWN_LEVEL, skills: Object.fromEntries(Object.keys(member.skills).map((skill) => [skill, best])) }
}

const change = (state: GameState, edit: (rival: Rival) => Rival): GameState =>
  state.rivals.list.reduce((next, { id }) => changeRival(next, id, edit), state)

/** The founder never runs out of money and keeps none of it. */
const fill = (state: GameState): GameState =>
  change(state, (rival) => ({
    ...rival,
    best: Infinity,
    firm: { ...rival.firm, accounts: { firm: { ...rival.firm.accounts.firm, cash: RICH } } },
  }))

/** The largest that the firm next door can ever be: every seat taken, everybody at the top, and more money than they can use. */
const createGrown = (hours: (typeof HOURS)[number]) => (seed: number): GameState => {
  const start = createAt(hours)(seed)
  let state = fill(start)
  for (let i = 0; i < LOOKS; i++) {
    state = fill(runRivals({ ...state, tick: state.tick + CHIEF_REVIEW_DAYS * TICKS_PER_DAY }, TICK_DT))
  }
  const grown = change(state, (rival) => ({
    ...rival,
    nextTick: start.tick,
    history: [],
    firm: { ...rival.firm, staff: rival.firm.staff.map(grow) },
  }))
  const settled = change(grown, (rival) => ({ ...rival, best: getRivalWorth(grown, rival.firm) }))
  return { ...start, rivals: settled.rivals }
}

const money = (value: number): string => `$${Math.round(value).toLocaleString('en-US')}`
const perMinute = (amount: number, start: GameState, state: GameState): number =>
  (amount * TICKS_PER_DAY * 60) / Math.max(1, state.tick - start.tick)

function readRival(state: GameState): number | null {
  const [rival] = state.rivals.list
  return rival && rival.firm.staff.length > 0 ? getRivalWorth(state, rival.firm) + rival.paidToFounder : null
}

const rivalGain: Measure = {
  id: 'rivalGain',
  label: 'The rival earned per minute, the part of its founder included',
  format: money,
  start: (start) => {
    const before = readRival(start)
    return {
      read: (state) => {
        const now = readRival(state)
        return now === null || before === null ? null : perMinute(now - before, start, state)
      },
    }
  },
}

const playerGain: Measure = {
  id: 'playerGain',
  label: 'The player earned per minute',
  format: money,
  start: (start) => ({ read: (state) => perMinute(getWorth(state) - getWorth(start), start, state) }),
}

const { play } = getTestPlayer('min-maxer')
const variants = HOURS.flatMap((hours): Variant[] => [
  { id: `${hours}-grown`, label: `After ${hours} hours, the rival is as large as it can ever be`, create: createGrown(hours), player: play },
  { id: `${hours}-alone`, label: `After ${hours} hours, nobody next door`, create: createAt(hours), player: play, off: ['feature:rivals'] },
])

export const rivalFirm: Scenario = {
  id: 'rival-firm',
  question: 'Can the firm next door run away from the player, and what does it cost the player to have it there?',
  setup: 'Firms from `balance/stations/`. The rival has every seat taken, everybody at the top level and more money than they can use. It would need far longer for that.',
  years: 1,
  games: 8,
  variants,
  measures: [rivalGain, playerGain],
  checks: [],
}
