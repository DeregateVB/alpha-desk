import { overflowStatCurve } from '../mastery'
import { ASK_AGAIN_DAYS, TICKS_PER_DAY } from '../../data/config'
import type { GameState } from '../../types/game'
import { dismiss } from '../chiefChoices'
import { decide } from '../decision'
import { record } from '../journal'
import { countSeatedStaff, getStaffSlots } from '../office'
import { enter, leave } from '../rivalFirm'
import { getAskPrice, getAskValue, getWhyStay } from '../rivalOffer'
import { addToStory, changeRival, findRivalOf } from '../rivals'
import { getFirstPlan } from '../skillTree'
import { isFeatureOn } from '../switches'
import { getBestSkill } from '../teams'
import type { ActionResult } from './shared'
import { fail, OFF, ok, payFromFirm } from './shared'

/** Asks somebody of a rival to come over. They decide themselves, and only then it costs something. */
export function askOver(state: GameState, staffId: string): ActionResult {
  if (!isFeatureOn('rivals')) return fail(OFF)
  const found = findRivalOf(state, staffId)
  if (!found) return fail('Nobody by that name works next door.')
  const { rival, member } = found
  if ((rival.asked[staffId] ?? 0) > state.tick) return fail(`${member.name} has just said no.`)
  if (countSeatedStaff(state) >= getStaffSlots(state)) return fail('Every seat is taken. A bigger office has room for more people.')
  const paid = payFromFirm(state, getAskPrice(member), `Not enough cash to ask ${member.name}.`)
  if (!paid.ok) return paid

  const { rngState, picked } = decide(
    state.rivals.rngState,
    [{ choice: 'go', value: getAskValue(state, rival, member), scale: 0.5, isKnown: true }],
    overflowStatCurve(getBestSkill(member)),
  )
  const asked = { ...state, rivals: { ...state.rivals, rngState } }
  if (!picked) {
    return ok(changeRival(asked, rival.id, (r) => ({
      ...addToStory(r, state.tick, { kind: 'stayed', name: member.name, reason: getWhyStay(state, rival, member) }),
      asked: { ...r.asked, [staffId]: state.tick + ASK_AGAIN_DAYS * TICKS_PER_DAY },
    })))
  }
  // Their shares are sold there, at the price of the market.
  const { state: world, firm } = leave({ ...asked, accounts: paid.state.accounts }, dismiss(enter(asked, rival.firm), member))
  const { [staffId]: _tie, ...ties } = rival.ties
  const gone = changeRival(world, rival.id, (r) => ({ ...addToStory(r, state.tick, { kind: 'left', name: member.name }), firm, ties }))
  const { study: _study, ...person } = member
  const next = { ...gone, staff: [...gone.staff, { ...person, studentId: null, skillPlan: getFirstPlan(state, member.role) }] }
  return ok(record(next, { kind: 'hired', subjectId: staffId, label: member.name }))
}
