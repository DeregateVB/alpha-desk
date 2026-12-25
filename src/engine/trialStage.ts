import { INVITE_SCALE, MAX_SKILL, TICKS_PER_DAY, TRIAL_INVITE_CASH, TRIAL_INVITE_SKILL } from '../data/config'
import type { GameState } from '../types/game'
import { endTrial, startTrial } from './actions/trial'
import { findJobOf } from './clients'
import { decide } from './decision'
import { getHrManager } from './insight'
import { record } from './journal'
import { getJobSeekers, getPromise } from './recruits'
import { getHunters } from './rivals'
import { getEffectiveness } from './staffMember'
import { getAnswerTick, getTrial, getTrialFee, getTrialProblem } from './trial'

/** Once per market day: a trial ends, or the firm invites the next person. */

/** The HR manager picks. Without one, the firm takes more or less whoever comes first. */
function invite(state: GameState): GameState {
  const { invites, rngState } = state.trials
  const budget = state.accounts.firm.cash * TRIAL_INVITE_CASH
  // Whoever was let go here is not asked back. The player can still do that.
  const former = new Set(getHunters(state).filter(({ tie }) => tie === 'worked').map(({ member }) => member.id))
  const options = getJobSeekers(state).flatMap(({ person }) => {
    if (former.has(person.id)) return []
    if (invites !== 'anyone' && person.role !== invites) return []
    if (getTrialFee(person) > budget || getTrialProblem(state, person)) return []
    const value = getPromise(person, state.staff)
    return value > 0 ? [{ choice: person.id, value, scale: INVITE_SCALE }] : []
  })
  if (options.length === 0) return state
  const manager = getHrManager(state)
  const skill = manager ? Math.min(MAX_SKILL, getEffectiveness(manager) * MAX_SKILL) : TRIAL_INVITE_SKILL
  const { picked, rngState: after } = decide(rngState, options, skill)
  const next = { ...state, trials: { ...state.trials, rngState: after } }
  const started = picked && startTrial(next, picked.choice)
  return started?.ok ? started.state : next
}

export function runTrials(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const trial = getTrial(state)
  if (!trial) {
    const free = state.trials.current ? { ...state, trials: { ...state.trials, current: null } } : state
    return free.trials.invites ? invite(free) : free
  }
  const { person, endsTick } = trial
  if (state.tick >= endsTick && state.tick < endsTick + TICKS_PER_DAY) {
    return record(state, { kind: 'trialOver', subjectId: person.id, label: `The trial of ${person.name} is over` })
  }
  // A client who has them now is not left alone.
  if (state.tick < getAnswerTick(trial) || findJobOf(state, person.id)) return state
  const ended = endTrial(state)
  return ended.ok ? ended.state : state
}
