import {
  CLOSE_TEAM_SIZE,
  FRESH_BURNOUT,
  LOSING_STREAK,
  QUIET_TEAM_SIZE,
  TICKS_PER_DAY,
  TIRED_BURNOUT,
  WAITED_DAYS,
  WINNING_STREAK,
} from '../data/config'
import { REGIMES_BY_ID } from '../data/regimes'
import type { DeskState, GameState, SituationId, StaffMember, TradeRun } from '../types/game'
import { getPerks } from './person'
import { isFeatureOn } from './switches'

/**
 * Perks that only count at certain moments. Once a day this file notes on each person which
 * moments of their own perks are there now (`now`), and the normal pipeline of the person does
 * the rest. So no stage and no screen has to ask when a perk counts.
 */

type SituationReader = (state: GameState, member: StaffMember) => boolean

const isMood = (tone: 'up' | 'down'): SituationReader => ({ macro }) => REGIMES_BY_ID.get(macro.regimeId)?.tone === tone

const getRun = ({ desk }: GameState, { id }: StaffMember): TradeRun | undefined => desk.runs[id]

const countTeam = ({ staff }: GameState, { accountId }: StaffMember): number =>
  staff.filter((member) => member.accountId === accountId).length

const READERS: Readonly<Record<SituationId, SituationReader>> = {
  marketUp: isMood('up'),
  marketDown: isMood('down'),
  waited: (state, member) => {
    const run = getRun(state, member)
    return run !== undefined && state.tick - run.tick >= WAITED_DAYS * TICKS_PER_DAY
  },
  winning: (state, member) => (getRun(state, member)?.streak ?? 0) >= WINNING_STREAK,
  losing: (state, member) => (getRun(state, member)?.streak ?? 0) <= -LOSING_STREAK,
  fresh: (_, { burnout }) => burnout <= FRESH_BURNOUT,
  tired: (_, { burnout }) => burnout >= TIRED_BURNOUT,
  quiet: (state, member) => countTeam(state, member) <= QUIET_TEAM_SIZE,
  crowded: (state, member) => countTeam(state, member) >= CLOSE_TEAM_SIZE,
}

/** Moments that matter to somebody's own perks and are there now. */
function getNow(state: GameState, member: StaffMember): SituationId[] {
  const wanted = new Set(getPerks(member).flatMap(({ parts = [] }) => parts.map(({ when }) => when)))
  return [...wanted].filter((id) => READERS[id](state, member))
}

const isSame = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id, i) => id === b[i])

/** Once per market day. Without the feature nobody keeps old moments. */
export function updateSituations(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const isUsed = isFeatureOn('situations')
  let hasChanged = false
  const staff = state.staff.map((member) => {
    const now = isUsed ? getNow(state, member) : []
    if (isSame(member.now ?? [], now)) return member
    hasChanged = true
    return { ...member, now: now.length > 0 ? now : undefined }
  })
  return hasChanged ? { ...state, staff } : state
}

/** After a trade: `profit` is null for a purchase. */
export function noteRun(desk: DeskState, traderId: string, tick: number, profit: number | null): DeskState {
  const before = desk.runs[traderId]
  const streak = before?.streak ?? 0
  const run: TradeRun = {
    tick,
    waited: before ? (tick - before.tick) / TICKS_PER_DAY : 0,
    streak: profit === null ? streak : profit > 0 ? Math.max(0, streak) + 1 : Math.min(0, streak) - 1,
  }
  return { ...desk, runs: { ...desk.runs, [traderId]: run } }
}

/** For people who leave. */
export function forgetRun(state: GameState, traderId: string): GameState {
  const { [traderId]: _gone, ...runs } = state.desk.runs
  return { ...state, desk: { ...state.desk, runs } }
}
