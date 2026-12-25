import { TICKS_PER_DAY, TRIAL_RIVALS_SHOWN } from '../../data/config'
import { ROLES } from '../../data/roles'
import type { GameState, StaffRole, TrialsState } from '../../types/game'
import { getMainStaff } from '../accounts'
import { countSeatedStaff, getStaffSlots } from '../office'
import { isOn } from '../switches'
import { getAnswerTick, getRestCost, getTrial, hasTrialChair } from '../trial'
import { daysToSeconds } from '../realTime'
import type { StaffView } from './staff'

/** Who is on trial, and how they do next to the others. */

export interface TrialView {
  current: {
    member: StaffView
    /** Until the trial is over. Null once it is. */
    daysLeft: number | null
    /** Until they go home without an answer. Null before the end. */
    answerInDays: number | null
    /** What they brought less their wage, per minute so far. */
    netPerMinute: number
    restCost: number
    /** Why they cannot simply stay. */
    keepProblem: string | null
    canPay: boolean
    /** Who could go for them, the same job first and then whoever brings least. */
    rivals: RivalView[]
  } | null
  invites: TrialsState['invites']
  inviteOptions: { id: StaffRole; label: string }[]
}

export interface RivalView {
  id: string
  name: string
  title: string
  level: number
  /** Their best skill. */
  skill: number
  /** Lately, per minute. Null while nothing is known. */
  netPerMinute: number | null
  ranks: string
}

const getRivalView = ({ id, name, title, level, skills, report, potential }: StaffView): RivalView => ({
  id,
  name,
  title,
  level,
  skill: Math.max(...skills.map(({ value }) => value)),
  netPerMinute: report?.lately ? report.lately.brought - report.lately.paid : null,
  ranks: getRanks(potential),
})

/** Such as "C to A". */
export function getRanks(potential: StaffView['potential']): string {
  const names = potential?.ranks.map(({ id }) => id) ?? []
  const [first, last] = [names[0], names.at(-1)]
  if (!first || !last) return ''
  return first === last ? first : `${first} to ${last}`
}

/** Null while there is no chair for a trial. */
export function getTrialView(state: GameState, members: readonly StaffView[]): TrialView | null {
  const trial = getTrial(state)
  if (!trial && !hasTrialChair(state)) return null
  const member = trial && members.find(({ id }) => id === trial.person.id)
  const toDays = (tick: number) => Math.max(1, Math.ceil((tick - state.tick) / TICKS_PER_DAY))
  const main = new Set(getMainStaff(state.staff).map(({ id }) => id))
  const hasSeat = countSeatedStaff(state) < getStaffSlots(state)
  const isOver = trial !== null && state.tick >= trial.endsTick
  return {
    current:
      trial && member
        ? {
            member,
            daysLeft: isOver ? null : toDays(trial.endsTick),
            answerInDays: isOver ? toDays(getAnswerTick(trial)) : null,
            netPerMinute:
              member.contribution / Math.max(1, daysToSeconds((state.tick - trial.startTick) / TICKS_PER_DAY) / 60),
            restCost: getRestCost(trial),
            keepProblem: hasSeat ? null : 'Every seat is taken',
            canPay: state.accounts.firm.cash >= getRestCost(trial),
            rivals: members
              .filter(({ id }) => id !== member.id && main.has(id))
              .sort(
                (a, b) =>
                  Number(b.role === member.role) - Number(a.role === member.role) ||
                  (a.report?.lately?.brought ?? 0) - (b.report?.lately?.brought ?? 0),
              )
              .slice(0, TRIAL_RIVALS_SHOWN)
              .map(getRivalView),
          }
        : null,
    invites: state.trials.invites,
    inviteOptions: Object.values(ROLES)
      .filter(({ id }) => isOn('role', id))
      .map(({ id, plural }) => ({ id, label: plural })),
  }
}
