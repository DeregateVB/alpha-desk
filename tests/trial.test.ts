import { expect, test } from 'vitest'
import { createAt } from '../balance/stations'
import { INSIGHT_FULL_DAYS, TICKS_PER_DAY, TRIAL_DAYS, TRIAL_FEE, TRIAL_INSIGHT, TRIAL_WAIT_DAYS } from '../src/data/config'
import { endTrial, fireStaff, keepFromTrial, setTrialInvites, startTrial, swapFromTrial } from '../src/engine/actions'
import type { ActionResult } from '../src/engine/actions'
import { getInsight, workTogether } from '../src/engine/insight'
import { getNeeds } from '../src/engine/needs'
import { countSeatedStaff, getStaffSlots } from '../src/engine/office'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { setSwitchedOff } from '../src/engine/switches'
import { getTrial } from '../src/engine/trial'
import { runTrials } from '../src/engine/trialStage'
import type { GameState } from '../src/types/game'

/** A real firm after five hours, with money. */
const firm: GameState = (() => {
  const state = createAt(5)(1)
  return { ...state, accounts: { ...state.accounts, firm: { ...state.accounts.firm, cash: 1_000_000 } } }
})()

const must = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

const recruit = firm.recruits.pool.find(({ person }) => getJobSeekers(firm).some((seeker) => seeker.person.id === person.id))!
const { person } = recruit
const started = must(startTrial(firm, person.id))

/** Only the days of the trial pass, so many of them are quick. */
function passDays(state: GameState, days: number): GameState {
  for (let i = 0; i < days; i++) state = runTrials({ ...state, tick: state.tick + TICKS_PER_DAY })
  return state
}

test('somebody on trial works without a seat, for a part of the price', () => {
  expect(started.staff.map(({ id }) => id)).toContain(person.id)
  expect(countSeatedStaff(started)).toBe(countSeatedStaff(firm))
  expect(firm.accounts.firm.cash - started.accounts.firm.cash).toBe(Math.round(person.hireCost * TRIAL_FEE))
  expect(getJobSeekers(started).some((seeker) => seeker.person.id === person.id)).toBe(false)
  const next = getJobSeekers(started)[0]!
  expect(startTrial(started, next.person.id).ok).toBe(false)
})

test('whoever stays costs as much as without a trial', () => {
  const roomy = { ...started, office: { ...started.office, tierId: createAt(100)(1).office.tierId } }
  expect(getStaffSlots(roomy)).toBeGreaterThan(countSeatedStaff(roomy))
  const kept = must(keepFromTrial(roomy))
  expect(firm.accounts.firm.cash - kept.accounts.firm.cash).toBeCloseTo(person.hireCost)
  expect(countSeatedStaff(kept)).toBe(countSeatedStaff(firm) + 1)
  expect(getTrial(kept)).toBeNull()
})

test('a full office needs a swap, and never seats too many', () => {
  const leaver = firm.staff.at(-1)!
  const full = { ...started, staff: started.staff }
  while (countSeatedStaff(full) < getStaffSlots(full)) full.staff = [...full.staff, { ...leaver, id: `extra-${full.staff.length}` }]
  expect(keepFromTrial(full).ok).toBe(false)
  expect(swapFromTrial(full, person.id).ok).toBe(false)
  const swapped = must(swapFromTrial(full, leaver.id))
  expect(countSeatedStaff(swapped)).toBe(getStaffSlots(swapped))
  expect(swapped.staff.some(({ id }) => id === leaver.id)).toBe(false)
})

test('whoever goes looks for a job again, but gets no second trial', () => {
  const gone = must(endTrial(started))
  expect(gone.staff).toHaveLength(firm.staff.length)
  // They come back with what they learned, and the firm next door can meet them too.
  expect(getJobSeekers(gone).filter((seeker) => seeker.person.id === person.id)).toHaveLength(1)
  expect(gone.rivals.hunters).toContainEqual(expect.objectContaining({ tie: 'worked' }))
  expect(startTrial(gone, person.id).ok).toBe(false)
})

test('the player is asked, and without an answer nobody stays', () => {
  const over = passDays(started, TRIAL_DAYS)
  expect(over.journal[0]?.kind).toBe('trialOver')
  expect(getNeeds(over, 'firm')?.some(({ id }) => id === 'trial')).toBe(true)
  const waiting = passDays(over, TRIAL_WAIT_DAYS - 1)
  expect(getTrial(waiting)).not.toBeNull()
  const gone = passDays(waiting, 1)
  expect(gone.trials.current).toBeNull()
  expect(gone.staff).toHaveLength(firm.staff.length)
})

test('nothing is hidden at the end of a trial', () => {
  expect(TRIAL_DAYS * TRIAL_INSIGHT).toBeGreaterThanOrEqual(INSIGHT_FULL_DAYS)
  const next = workTogether(started)
  const colleague = firm.staff.find(({ id }) => getInsight(firm, id) < INSIGHT_FULL_DAYS - 1)
  expect(getInsight(next, person.id) - getInsight(started, person.id)).toBe(TRIAL_INSIGHT)
  if (colleague) expect(getInsight(next, colleague.id) - getInsight(firm, colleague.id)).toBe(1)
})

test('the firm invites by itself only if asked, and only what it can afford', () => {
  expect(getTrial(passDays(firm, 5))).toBeNull()
  const asked = must(setTrialInvites(firm, 'trader'))
  const invited = getTrial(passDays(asked, 1))
  expect(invited?.person.role).toBe('trader')
  const poor = { ...asked, accounts: { ...asked.accounts, firm: { ...asked.accounts.firm, cash: 100 } } }
  // An intern costs nothing, so even a poor firm can try one.
  expect(getTrial(passDays(poor, 5))?.paid ?? 0).toBeLessThan(5)
})

test('a trial survives saving, and firing somebody ends it', () => {
  const loaded = migrateSave(JSON.parse(JSON.stringify(started)))!
  expect(loaded.trials).toEqual(started.trials)
  expect(getStaffTabView(loaded).trial?.current?.member.id).toBe(person.id)
  const { trials: _none, ...old } = JSON.parse(JSON.stringify(started))
  expect(migrateSave(old)!.trials.current).toBeNull()
  expect(runTrials({ ...must(fireStaff(started, person.id)), tick: TICKS_PER_DAY }).trials.current).toBeNull()
})

test('without a rival firm, whoever goes home waits where they waited before', () => {
  setSwitchedOff(['feature:rivals'])
  const gone = must(endTrial(started))
  setSwitchedOff()
  expect(gone.recruits.pool).toContainEqual(recruit)
})
