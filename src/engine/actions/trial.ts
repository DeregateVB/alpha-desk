import { TICKS_PER_DAY, TRIAL_DAYS } from '../../data/config'
import { ROLES } from '../../data/roles'
import type { GameState, TrialsState } from '../../types/game'
import { getMainStaff } from '../accounts'
import { findJobOf } from '../clients'
import { record } from '../journal'
import { countSeatedStaff, getStaffSlots } from '../office'
import { getJobSeekers, removeRecruit } from '../recruits'
import { getFirstPlan } from '../skillTree'
import { createStaffMember } from '../staffMember'
import { isFeatureOn } from '../switches'
import { getRestCost, getTrial, getTrialFee, getTrialProblem } from '../trial'
import { ON_LOAN } from './firm'
import type { ActionResult } from './shared'
import { fail, OFF, ok, payFromFirm } from './shared'
import { fireStaff } from './staff'

/** People on trial: they start, and then they stay, take the seat of somebody else, or go. */

const NO_TRIAL = 'Nobody is on trial.'

export function startTrial(state: GameState, candidateId: string): ActionResult {
  if (!isFeatureOn('trials')) return fail(OFF)
  const seekers = getJobSeekers(state)
  const seeker = seekers.find(({ person }) => person.id === candidateId)
  if (!seeker) return fail('This person is not looking for a job.')
  const { person, leavesTick } = seeker
  const problem = getTrialProblem(state, person)
  if (problem) return fail(problem)
  const fee = getTrialFee(person)
  const paid = payFromFirm(state, fee, 'Not enough cash for a trial.')
  if (!paid.ok) return paid
  const member = { ...createStaffMember(person), skillPlan: getFirstPlan(state, person.role) }
  const endsTick = state.tick + TRIAL_DAYS * TICKS_PER_DAY
  // Whoever has found another job since does not come back, so nobody has to remember them.
  const triedIds = [...state.trials.triedIds.filter((id) => seekers.some((other) => other.person.id === id)), person.id]
  const current = { person, leavesTick, startTick: state.tick, endsTick, paid: fee }
  const next = { ...paid.state, staff: [...state.staff, member], trials: { ...state.trials, current, triedIds } }
  return ok(removeRecruit(next, person.id))
}

const clear = (state: GameState): GameState => ({ ...state, trials: { ...state.trials, current: null } })

/** They get a free seat, for what is left of their price. */
export function keepFromTrial(state: GameState): ActionResult {
  const trial = getTrial(state)
  if (!trial) return fail(NO_TRIAL)
  if (countSeatedStaff(state) >= getStaffSlots(state)) {
    return fail('Every seat is taken. Let them take the seat of somebody else, or move to a bigger office.')
  }
  const { id, name } = trial.person
  const paid = payFromFirm(state, getRestCost(trial), `Not enough cash to keep ${name}.`)
  if (!paid.ok) return paid
  return ok(record(clear(paid.state), { kind: 'hired', subjectId: id, label: name }))
}

/** They stay, and somebody else goes for them. */
export function swapFromTrial(state: GameState, staffId: string): ActionResult {
  const trial = getTrial(state)
  if (!trial) return fail(NO_TRIAL)
  if (trial.person.id === staffId) return fail('Nobody can take their own seat.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  if (!getMainStaff(state.staff).some(({ id }) => id === staffId)) return fail('Pick somebody of your main team.')
  const free = fireStaff(state, staffId)
  return free.ok ? keepFromTrial(free.state) : free
}

/** They go home and look for a job again, as long as nobody else has hired them. */
export function endTrial(state: GameState): ActionResult {
  const trial = getTrial(state)
  if (!trial) return fail(NO_TRIAL)
  const gone = fireStaff(state, trial.person.id)
  if (!gone.ok) return gone
  const next = clear(gone.state)
  const { person, leavesTick } = trial
  // People who wait forever are on their own list.
  if (leavesTick === null || leavesTick <= state.tick) return ok(next)
  return ok({ ...next, recruits: { ...next.recruits, pool: [...next.recruits.pool, { person, leavesTick }] } })
}

/** Whom the firm invites by itself whenever the chair is free. Null: nobody. */
export function setTrialInvites(state: GameState, invites: TrialsState['invites']): ActionResult {
  if (!isFeatureOn('trials')) return fail(OFF)
  if (invites !== null && invites !== 'anyone' && !Object.hasOwn(ROLES, invites)) return fail('Unknown job.')
  return ok({ ...state, trials: { ...state.trials, invites } })
}
