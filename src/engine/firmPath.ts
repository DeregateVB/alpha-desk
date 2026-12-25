import { TICKS_PER_DAY } from '../data/config'
import { FIRM_MILESTONES, FIRM_STAGES } from '../data/firmStages'
import { FRIEND_TRUST } from '../data/regulars'
import { OFFICE_TIERS } from '../data/offices'
import type { FirmGoal, FirmPathState, FirmStage, GameState, GoalId } from '../types/game'
import { getFundWorth } from './fund'
import { record } from './journal'
import { countSeatedStaff, getOfficeTier } from './office'
import { getRescueDebt } from './rescue'
import { getFirmWorth } from './worth'

/**
 * The long path of the trading firm. It goes through stages, and each opens something new.
 * Milestones count only the first time and bring reputation. Nothing here ever gets lost,
 * and nothing here says what a stage or reputation does: those systems ask.
 */

export interface GoalDefinition {
  label: string
  kind: 'money' | 'count' | 'share'
  read: (state: GameState) => number
}

/** Everything that stages and milestones can ask for. Append one for a new system. */
export const GOALS: Readonly<Record<GoalId, GoalDefinition>> = {
  worth: {
    label: 'Your firm is worth',
    kind: 'money',
    read: (state) => getFirmWorth(state) - getRescueDebt(state),
  },
  team: { label: 'People in your team', kind: 'count', read: countSeatedStaff },
  // Of the people who are here now, for whoever they traded.
  goodTrades: {
    label: 'Trades of your team that made money',
    kind: 'count',
    read: ({ staff }) =>
      staff.reduce((sum, { role, record: r }) => sum + (role === 'trader' ? r.goodTrades : 0), 0),
  },
  office: {
    label: 'Office',
    kind: 'count',
    read: (state) => OFFICE_TIERS.indexOf(getOfficeTier(state)) + 1,
  },
  reputation: { label: 'Reputation', kind: 'count', read: getReputation },
  clientsServed: { label: 'Happy clients', kind: 'count', read: ({ clients }) => clients.served },
  clientGain: { label: 'Best gain for a client', kind: 'share', read: ({ clients }) => clients.bestGain },
  clientFriends: {
    label: 'Clients who are friends of the house',
    kind: 'count',
    read: ({ clients }) => clients.known.filter(({ trust }) => trust >= FRIEND_TRUST).length,
  },
  fundSize: { label: 'Money in your fund', kind: 'money', read: getFundWorth },
}

export const createFirmPath = (): FirmPathState => ({ stageId: FIRM_STAGES[0].id, milestones: [] })

export function getReputation({ firmPath }: Pick<GameState, 'firmPath'>): number {
  return FIRM_MILESTONES.reduce(
    (sum, { id, reputation }) => sum + (firmPath.milestones.includes(id) ? reputation : 0),
    0,
  )
}

const getStageIndex = ({ firmPath }: Pick<GameState, 'firmPath'>): number =>
  Math.max(0, FIRM_STAGES.findIndex(({ id }) => id === firmPath.stageId))

export const getStage = (state: Pick<GameState, 'firmPath'>): FirmStage =>
  FIRM_STAGES[getStageIndex(state)] ?? FIRM_STAGES[0]

/** Null in the last one. */
export const getNextStage = (state: Pick<GameState, 'firmPath'>): FirmStage | null =>
  FIRM_STAGES[getStageIndex(state) + 1] ?? null

/** Whether the firm has come this far. A stage that no longer exists holds nobody back. */
export const hasStage = (state: Pick<GameState, 'firmPath'>, stageId: string): boolean =>
  FIRM_STAGES.findIndex(({ id }) => id === stageId) <= getStageIndex(state)

const isMet = (state: GameState, { id, amount }: FirmGoal): boolean => GOALS[id].read(state) >= amount

/** Every milestone and stage that the firm has earned by now, without writing anything down. */
export function catchUp(state: GameState): GameState {
  const milestones = FIRM_MILESTONES.filter(
    ({ id, goal }) => state.firmPath.milestones.includes(id) || isMet(state, goal),
  ).map(({ id }) => id)
  let next: GameState = { ...state, firmPath: { ...state.firmPath, milestones } }
  for (;;) {
    const stage = getNextStage(next)
    if (!stage || !stage.goals.every((goal) => isMet(next, goal))) return next
    next = { ...next, firmPath: { ...next.firmPath, stageId: stage.id } }
  }
}

/** Once per market day: notes what the firm has reached for the first time. */
export function followPath(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const before = state.firmPath
  let next = catchUp(state)
  for (const { id, name } of FIRM_MILESTONES) {
    if (before.milestones.includes(id) || !next.firmPath.milestones.includes(id)) continue
    next = record(next, { kind: 'milestone', subjectId: id, label: name })
  }
  const stage = getStage(next)
  return stage.id === getStage(state).id
    ? next
    : record(next, { kind: 'stageReached', subjectId: stage.id, label: stage.name })
}

// View --------------------------------------------------------------------------------------

export interface GoalView {
  label: string
  kind: GoalDefinition['kind']
  value: number
  amount: number
  /** 0 to 1. */
  share: number
  isMet: boolean
}

export interface FirmPathView {
  stage: FirmStage
  number: number
  /** Null in the last stage. */
  next: { stage: FirmStage; goals: GoalView[] } | null
  reputation: number
  /** The next one of each kind. */
  upcoming: { id: string; name: string; reputation: number; goal: GoalView }[]
  reached: { id: string; name: string; reputation: number }[]
}

export function getGoalView(state: GameState, { id, amount }: FirmGoal): GoalView {
  const { label, kind, read } = GOALS[id]
  const value = read(state)
  return {
    label,
    kind,
    value,
    amount,
    share: Math.min(1, Math.max(0, value / amount)),
    isMet: value >= amount,
  }
}

export function getFirmPathView(state: GameState): FirmPathView {
  const next = getNextStage(state)
  const isReached = ({ id }: { id: string }) => state.firmPath.milestones.includes(id)
  const upcoming = new Map<GoalId, FirmPathView['upcoming'][number]>()
  for (const { id, name, reputation, goal } of FIRM_MILESTONES) {
    if (isReached({ id }) || upcoming.has(goal.id)) continue
    upcoming.set(goal.id, { id, name, reputation, goal: getGoalView(state, goal) })
  }
  return {
    stage: getStage(state),
    number: getStageIndex(state) + 1,
    next: next && { stage: next, goals: next.goals.map((goal) => getGoalView(state, goal)) },
    reputation: getReputation(state),
    upcoming: [...upcoming.values()].sort((a, b) => b.goal.share - a.goal.share),
    reached: FIRM_MILESTONES.filter(isReached),
  }
}
