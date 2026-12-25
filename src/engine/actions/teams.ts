import { MAX_COMPANY_NAME_LENGTH, TEAM_MOST_SHARE, TEAM_TAKE_TRUST, TEAM_USUAL_SHARE } from '../../data/config'
import { TEAM_PLACES_BY_ID } from '../../data/teams'
import { TEAM_WISHES } from '../../data/wishes'
import type { AccountId, Accounts, GameState, Team } from '../../types/game'
import { createAccount, FIRM_ID, getAccount, getTeamAccountId, isTeamAccount, setAccount } from '../accounts'
import { findJobOf } from '../clients'
import { forgetHelp } from '../helping'
import { record } from '../journal'
import { askFor, createMind } from '../minds'
import { countSeatedStaff, getStaffSlots } from '../office'
import { releasePositions } from '../positions'
import { getJobSeekers, removeRecruit } from '../recruits'
import { getFirstPlan, getUsualPlan } from '../skillTree'
import { createStaffMember } from '../staffMember'
import { canDo } from '../staffTasks'
import { isFeatureOn } from '../switches'
import { changeTeam, findTeam, getChief, getSeats, getTeamPeople, isPlaceOpen, tell } from '../teams'
import { isOnTrial, ON_TRIAL } from '../trial'
import { ON_LOAN, sellUnmanaged } from './firm'
import type { ActionResult } from './shared'
import { fail, OFF, ok, payFromFirm, updateStaff } from './shared'
import { fireStaff } from './staff'

/** Extra teams: what the player decides about them. Everything else is up to the chief. */

const NO_TEAM = 'This team is gone.'
const NO_SEAT = 'Every seat of your main team is taken.'

const getTeam = (state: GameState, teamId: number): Team | undefined => state.teams.list.find(({ id }) => id === teamId)

/** Lets somebody work for another account of the house. Their shares stay behind, and an extra team sells them. */
function changeSide(state: GameState, staffId: string, accountId: AccountId): ActionResult {
  const member = state.staff.find(({ id }) => id === staffId)
  if (!member) return fail('Nobody by that name works here.')
  if (findJobOf(state, staffId)) return fail(ON_LOAN)
  if (isOnTrial(state, staffId)) return fail(ON_TRIAL)
  const from = member.accountId
  const free = forgetHelp(releasePositions(state, staffId), staffId)
  // In a team nobody but themselves spends their skill points.
  const skillPlan = member.skillPlan.length > 0 || !isTeamAccount(accountId) ? member.skillPlan : getUsualPlan(member)
  const moved = updateStaff(free, staffId, (m) => ({ ...m, accountId, skillPlan }))
  return moved.ok && isTeamAccount(from) ? ok(sellUnmanaged(moved.state, from)) : moved
}

/** Somebody of the firm, or somebody who looks for a job, leads a team from now on. */
function seatChief(state: GameState, team: Team, personId: string): ActionResult {
  const member = state.staff.find(({ id }) => id === personId)
  const person = member ?? getJobSeekers(state).find((seeker) => seeker.person.id === personId)?.person
  if (!person || !canDo(person, 'leadTeam')) return fail('Pick a desk leader.')
  if (member && isTeamAccount(member.accountId)) return fail(`${member.name} works for a team already.`)
  let seated: ActionResult
  if (member) {
    seated = changeSide(state, personId, team.accountId)
    // The player still leads the chief, so the points stay with the plan they had.
    if (seated.ok) seated = updateStaff(seated.state, personId, (m) => ({ ...m, skillPlan: member.skillPlan }))
  } else {
    const candidate = getJobSeekers(state).find((seeker) => seeker.person.id === personId)?.person
    if (!candidate) return fail('This person is not looking for a job.')
    const paid = payFromFirm(state, candidate.hireCost, `Not enough cash to hire ${candidate.name}.`)
    if (!paid.ok) return paid
    const chief = { ...createStaffMember(candidate, team.accountId), skillPlan: getFirstPlan(state, candidate.role) }
    seated = ok(removeRecruit({ ...paid.state, staff: [...paid.state.staff, chief] }, candidate.id))
  }
  if (!seated.ok) return seated
  const before = getChief(state, team)?.name
  const led = changeTeam(seated.state, team.id, (t) => ({ ...t, chiefId: personId, mind: { ...createMind(), wishId: t.mind.wishId } }))
  return ok(tell(led, team.id, { kind: 'chief', name: person.name, ...(before && { other: before }) }))
}

/** A chief who is replaced goes back to the main team if there is a seat, and leaves the firm if not. */
function releaseChief(state: GameState, team: Team): ActionResult {
  const chief = getChief(state, team)
  if (!chief) return ok(state)
  return countSeatedStaff(state) < getStaffSlots(state) ? changeSide(state, chief.id, FIRM_ID) : fireStaff(state, chief.id)
}

/** Rents a place for a new team. `chiefId` is a desk leader of the firm or one who looks for a job. */
export function openTeam(state: GameState, placeId: string, name: string, chiefId: string): ActionResult {
  if (!isFeatureOn('teams')) return fail(OFF)
  const place = TEAM_PLACES_BY_ID.get(placeId)
  if (!place) return fail('Unknown place.')
  if (state.teams.list.some((team) => team.placeId === placeId)) return fail('A team works there already.')
  if (!isPlaceOpen(state, place)) return fail('Your firm needs a larger office first.')
  const cleanName = name.trim().slice(0, MAX_COMPANY_NAME_LENGTH)
  if (!cleanName) return fail('Give the team a name.')
  const paid = payFromFirm(state, place.cost, 'Not enough cash for this place.')
  if (!paid.ok) return paid
  const id = state.teams.nextId
  const team: Team = {
    id,
    accountId: getTeamAccountId(id),
    placeId,
    openedTick: state.tick,
    chiefId: null,
    mind: createMind(),
    share: TEAM_USUAL_SHARE,
    given: 0,
    bestProfit: 0,
    paidToChief: 0,
    nextTick: state.tick,
    offers: [],
    starIds: [],
    log: [],
  }
  const opened = setAccount(paid.state, createAccount(team.accountId, cleanName, 0))
  const told = tell({ ...opened, teams: { ...opened.teams, nextId: id + 1, list: [...opened.teams.list, team] } }, id, { kind: 'opened', name: cleanName })
  const led = seatChief(told, team, chiefId)
  return led.ok ? ok(record(led.state, { kind: 'teamOpened', subjectId: team.accountId, label: `${cleanName} opens its doors` })) : led
}

/** Gives a team another chief. */
export function appointChief(state: GameState, teamId: number, personId: string): ActionResult {
  if (!isFeatureOn('teams')) return fail(OFF)
  const team = getTeam(state, teamId)
  if (!team) return fail(NO_TEAM)
  if (team.chiefId === personId && getChief(state, team)) return fail('This person leads the team already.')
  // The new one first, or a mistake would cost the old one.
  const led = seatChief(state, team, personId)
  return led.ok ? releaseChief(led.state, team) : led
}

/** What the player asks the chief for. Null leaves them a free hand. */
export function setTeamWish(state: GameState, teamId: number, wishId: string | null): ActionResult {
  const team = getTeam(state, teamId)
  if (!team) return fail(NO_TEAM)
  if (wishId !== null && !TEAM_WISHES.some(({ id }) => id === wishId)) return fail('Unknown wish.')
  return team.mind.wishId === wishId ? ok(state) : ok(changeTeam(state, teamId, (t) => ({ ...t, mind: askFor(t.mind, wishId) })))
}

/** Part of all the money of the firm that a team may have. */
export function setTeamShare(state: GameState, teamId: number, share: number): ActionResult {
  if (!getTeam(state, teamId)) return fail(NO_TEAM)
  if (!Number.isFinite(share) || share < 0 || share > TEAM_MOST_SHARE) return fail(`Pick between 0% and ${TEAM_MOST_SHARE * 100}%.`)
  return ok(changeTeam(state, teamId, (team) => ({ ...team, share })))
}

/** Takes somebody of an extra team into the main one. The chief does not like it. */
export function takeFromTeam(state: GameState, staffId: string): ActionResult {
  const member = state.staff.find(({ id }) => id === staffId)
  const team = member && findTeam(state, member.accountId)
  if (!member || !team) return fail('This person does not work for an extra team.')
  if (member.id === team.chiefId) return fail('Pick another chief first.')
  if (countSeatedStaff(state) >= getStaffSlots(state)) return fail(NO_SEAT)
  const moved = changeSide(state, staffId, FIRM_ID)
  if (!moved.ok) return moved
  const told = tell(moved.state, team.id, { kind: 'toMain', name: member.name })
  return ok(changeTeam(told, team.id, (t) => ({
    ...t,
    offers: t.offers.filter((offer) => offer.staffId !== staffId),
    mind: { ...t.mind, trust: Math.max(0, t.mind.trust - TEAM_TAKE_TRUST) },
  })))
}

/** Gives somebody of the main team to a chief, who decides about them from then on. */
export function giveToTeam(state: GameState, staffId: string, teamId: number): ActionResult {
  const team = getTeam(state, teamId)
  const member = state.staff.find(({ id }) => id === staffId)
  if (!team) return fail(NO_TEAM)
  if (!member || member.accountId !== FIRM_ID) return fail('Pick somebody of your main team.')
  if (!canDo(member, 'trade') && !canDo(member, 'advise')) return fail('An extra team needs traders and analysts.')
  if (getTeamPeople(state, team).length >= getSeats(team)) return fail('Every seat of this team is taken.')
  const moved = changeSide(state, staffId, team.accountId)
  return moved.ok ? ok(tell(moved.state, teamId, { kind: 'fromMain', name: member.name })) : moved
}

/** Sells everything and gives the money back to the firm. The people leave, and the chief comes back if there is a seat. */
export function closeTeam(state: GameState, teamId: number): ActionResult {
  const team = getTeam(state, teamId)
  if (!team) return fail(NO_TEAM)
  let next = state
  for (const { id } of getTeamPeople(state, team)) {
    if (id === team.chiefId) continue
    const gone = fireStaff(next, id)
    if (gone.ok) next = gone.state
  }
  const released = releaseChief(next, team)
  if (!released.ok) return released
  const sold = sellUnmanaged(released.state, team.accountId)
  const account = getAccount(sold, team.accountId)
  const { firm } = sold.accounts
  const accounts: Accounts = { ...sold.accounts, firm: { ...firm, cash: firm.cash + (account ? account.cash - account.upkeep.unpaid : 0) } }
  delete accounts[team.accountId]
  return ok({ ...sold, accounts, teams: { ...sold.teams, list: sold.teams.list.filter(({ id }) => id !== teamId) } })
}
