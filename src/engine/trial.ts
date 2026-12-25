import { TICKS_PER_DAY, TRIAL_FEE, TRIAL_FROM_TEAM, TRIAL_WAIT_DAYS } from '../data/config'
import type { GameState, StaffCandidate, Trial, TrialsState } from '../types/game'
import { getMainStaff } from './accounts'
import { isFeatureOn } from './switches'

/**
 * Somebody works here for a while before the player decides. They are a normal member of the
 * staff, so they trade, learn and cost a wage like everyone. This slice only knows who it is,
 * and until when. They need no seat, and the firm gets to know them faster (`insight.ts`).
 */

export const createTrials = (seed: number): TrialsState => ({
  // Mixed, so that invitations do not follow the same numbers as the market.
  rngState: (seed ^ 0x3c6ef372) >>> 0,
  current: null,
  triedIds: [],
  invites: null,
})

export const ON_TRIAL = 'They are on trial. Keep them first.'

type HasTrials = Pick<GameState, 'trials' | 'staff'>

/** Null as well once that person was fired in another way. */
export function getTrial({ trials: { current }, staff }: HasTrials): Trial | null {
  return current && staff.some(({ id }) => id === current.person.id) ? current : null
}

export const isOnTrial = ({ trials }: Pick<GameState, 'trials'>, id: string): boolean =>
  trials.current?.person.id === id

/** They wait for an answer. */
export function isTrialOver(state: HasTrials & Pick<GameState, 'tick'>): boolean {
  const trial = getTrial(state)
  return trial !== null && state.tick >= trial.endsTick
}

/** When they go home without an answer. */
export const getAnswerTick = ({ endsTick }: Trial): number => endsTick + TRIAL_WAIT_DAYS * TICKS_PER_DAY

export const getTrialFee = ({ hireCost }: Pick<StaffCandidate, 'hireCost'>): number => Math.round(hireCost * TRIAL_FEE)

/** What is still to pay for somebody who stays. */
export const getRestCost = ({ person, paid }: Trial): number => Math.max(0, person.hireCost - paid)

/** A small team has nobody who could look after someone new. */
export const hasTrialChair = ({ staff }: Pick<GameState, 'staff'>): boolean =>
  isFeatureOn('trials') && getMainStaff(staff).length >= TRIAL_FROM_TEAM

/** Why this person cannot start on trial now, or null. */
export function getTrialProblem(state: GameState, person: StaffCandidate): string | null {
  if (!hasTrialChair(state)) return `A trial needs a team of ${TRIAL_FROM_TEAM}.`
  if (getTrial(state)) return 'Somebody else is on trial.'
  if (state.trials.triedIds.includes(person.id)) return `${person.name} had a trial already.`
  if (state.accounts.firm.cash < getTrialFee(person)) return 'Not enough cash for a trial.'
  return null
}
