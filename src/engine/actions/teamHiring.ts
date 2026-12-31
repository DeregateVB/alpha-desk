import { TEAM_SPEND_CHOICES, TEAM_SPEND_SHARE } from '../../data/config'
import type { GameState, StaffMember, Team, TeamHiring } from '../../types/game'
import { getAccount, setAccount } from '../accounts'
import { record } from '../journal'
import { createMind } from '../minds'
import { countSeatedStaff, getStaffSlots } from '../office'
import { getJobSeekers, startWork } from '../recruits'
import { getUsualPlan } from '../skillTree'
import { isFeatureOn } from '../switches'
import { changeTeam, getChief, getGap, getSeats, getTeamHireProblem, getTeamPeople, giveMoney, tell } from '../teams'
import type { ActionResult } from './shared'
import { fail, OFF, ok, updateStaff } from './shared'
import { changeSide, getTeam, NO_SEAT, NO_TEAM, releaseChief } from './teams'

/** Whom an extra team gets, and who leads which one. Without any of it the chief decides alone. */

/** Says who fills the seats, what one person may cost and how many people the team may have. Nobody loses a seat by it. */
export function setTeamHiring(state: GameState, teamId: number, { isByPlayer, spendShare = TEAM_SPEND_SHARE, mostPeople }: TeamHiring): ActionResult {
  if (!isFeatureOn('teamHiring')) return fail(OFF)
  const team = getTeam(state, teamId)
  if (!team) return fail(NO_TEAM)
  if (!TEAM_SPEND_CHOICES.includes(spendShare)) return fail('Pick one of the limits.')
  const seats = getSeats(team)
  const most = mostPeople ?? seats
  if (!Number.isInteger(most) || most < 1 || most > seats) return fail(`This place has ${seats} seats.`)
  const hiring: TeamHiring = {
    ...(isByPlayer && { isByPlayer }),
    ...(spendShare !== TEAM_SPEND_SHARE && { spendShare }),
    ...(most < seats && { mostPeople: most }),
  }
  return ok(changeTeam(state, teamId, ({ hiring: _before, ...rest }) => (Object.keys(hiring).length > 0 ? { ...rest, hiring } : rest)))
}

/**
 * Hires a trader or analyst straight into a team, without a seat in the main office. The team
 * pays, and the firm adds what is missing. From then on the chief decides about them.
 */
export function hireToTeam(state: GameState, personId: string, teamId: number): ActionResult {
  if (!isFeatureOn('teamHiring')) return fail(OFF)
  const team = getTeam(state, teamId)
  if (!team) return fail(NO_TEAM)
  const person = getJobSeekers(state).find((seeker) => seeker.person.id === personId)?.person
  if (!person) return fail('This person is not looking for a job.')
  const problem = getTeamHireProblem(state, team, person)
  if (problem) return fail(problem)
  const gap = getGap(state, team, person.hireCost)
  const funded = gap > 0 ? giveMoney(state, team, gap) : state
  const account = getAccount(funded, team.accountId)
  if (!account) return fail(NO_TEAM)
  const paid = setAccount(funded, { ...account, cash: account.cash - person.hireCost })
  // In a team nobody but themselves spends their skill points.
  const seated = updateStaff(startWork(paid, person, team.accountId), personId, (member) => ({ ...member, skillPlan: getUsualPlan(member) }))
  if (!seated.ok) return seated
  const told = tell(seated.state, teamId, { kind: 'hired', name: person.name })
  return ok(record(told, { kind: 'hired', subjectId: person.id, label: `${person.name}, for ${account.name}` }))
}

/** A chief starts anew with every team: the wish stays, and trust has to grow again. */
const lead = (state: GameState, team: Team, chief: StaffMember | undefined, before: StaffMember | undefined): GameState => {
  const led = changeTeam(state, team.id, (t) => ({ ...t, chiefId: chief?.id ?? null, mind: { ...createMind(), wishId: t.mind.wishId } }))
  if (chief) return tell(led, team.id, { kind: 'chief', name: chief.name, ...(before && { other: before.name }) })
  return before ? tell(led, team.id, { kind: 'chiefGone', name: before.name }) : led
}

/** Sends a chief to another team, where they change places with its chief if there is one. Null: back to the main team. */
export function reassignChief(state: GameState, teamId: number, toTeamId: number | null): ActionResult {
  if (!isFeatureOn('teamHiring')) return fail(OFF)
  const from = getTeam(state, teamId)
  const chief = from && getChief(state, from)
  if (!from) return fail(NO_TEAM)
  if (!chief) return fail('This team has no chief.')
  if (toTeamId === null) {
    if (countSeatedStaff(state) >= getStaffSlots(state)) return fail(NO_SEAT)
    const released = releaseChief(state, from, false)
    return released.ok ? ok(lead(released.state, from, undefined, chief)) : released
  }
  const to = getTeam(state, toTeamId)
  if (!to || to.id === from.id) return fail(NO_TEAM)
  const other = getChief(state, to)
  if (!other && getTeamPeople(state, to).length >= getSeats(to)) return fail('Every seat of this team is taken.')
  let next = state
  for (const [person, team] of [[chief, to], [other, from]] as const) {
    if (!person) continue
    const moved = changeSide(next, person.id, team.accountId)
    if (!moved.ok) return moved
    // The player still leads the chief, so the points stay with the plan they had.
    const planned = updateStaff(moved.state, person.id, (member) => ({ ...member, skillPlan: person.skillPlan }))
    if (!planned.ok) return planned
    next = planned.state
  }
  return ok(lead(lead(next, to, chief, other), from, other, chief))
}
