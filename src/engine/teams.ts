import { CHIEF_CHARACTER, INSIGHT_FULL_DAYS, INVITE_TRAIT_VALUE, MAX_SKILL, TEAM_LEVEL_WORTH, TEAM_LOG_LENGTH, TEAM_SPEND_SHARE } from '../data/config'
import { OFFICE_TIERS } from '../data/offices'
import { ROLES } from '../data/roles'
import { MAIN_TEAM_NAME, TEAM_PLACES_BY_ID } from '../data/teams'
import type { AccountId, GameState, StaffCandidate, StaffMember, StaffSkill, Team, TeamEvent, TeamHiring, TeamPlace, TeamsState } from '../types/game'
import { FIRM_ID, getAccount, setAccount } from './accounts'
import { addLeanings, type Leanings } from './decision'
import { getLeanings } from './minds'
import { getOfficeStep } from './office'
import { getGoalLeanings } from './lifeGoals'
import { getNature } from './person'
import { createRolls } from './rng'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getKnownTraits, getTraitsWorth } from './traits'
import { getAccountWorth } from './worth'

/**
 * Facts about the extra teams of the trading firm. The player picks a chief, the money and one
 * wish, and the chief decides about everyone else (`teamStage.ts`). A team is an account of its
 * own: its people are normal staff who work for it, so the desk, the desk leader's attention and
 * the wages need no code for them. All teams follow the same rules as the main one.
 */

export const createTeams = (seed: number): TeamsState => ({
  // Mixed, so that a chief never changes the luck of the market.
  rngState: (seed ^ 0x71c3a9d5) >>> 0,
  nextId: 1,
  list: [],
})

export const findTeam = ({ teams }: Pick<GameState, 'teams'>, accountId: AccountId): Team | undefined =>
  teams.list.find((team) => team.accountId === accountId)

/** What a pot of money is called where teams stand next to each other. */
export const getAccountName = ({ accounts, teams }: Pick<GameState, 'accounts' | 'teams'>, id: AccountId): string =>
  id === FIRM_ID && teams.list.length > 0 ? MAIN_TEAM_NAME : (accounts[id]?.name ?? 'An extra team')

export const getTeamPeople = ({ staff }: Pick<GameState, 'staff'>, { accountId }: Pick<Team, 'accountId'>): StaffMember[] =>
  staff.filter((member) => member.accountId === accountId)

/** Undefined once the chief left or works somewhere else. */
export const getChief = ({ staff }: Pick<GameState, 'staff'>, { accountId, chiefId }: Pick<Team, 'accountId' | 'chiefId'>): StaffMember | undefined =>
  staff.find((member) => member.id === chiefId && member.accountId === accountId && canDo(member, 'leadTeam'))

/** Whether somebody else than the player decides about this person. */
export const isManaged = ({ teams }: Pick<GameState, 'teams'>, { id, accountId }: Pick<StaffMember, 'id' | 'accountId'>): boolean =>
  teams.list.some((team) => team.accountId === accountId && team.chiefId !== id)

// Places --------------------------------------------------------------------------------

/** Whether the firm is large enough for it. */
export const isPlaceOpen = (state: GameState, { fromOffice }: TeamPlace): boolean =>
  getOfficeStep(state) >= OFFICE_TIERS.findIndex(({ id }) => id === fromOffice)

export const getSeats = ({ placeId }: Pick<Team, 'placeId'>): number => TEAM_PLACES_BY_ID.get(placeId)?.seats ?? 0

/** What the player set about hiring there. Empty while that is switched off. */
export const getHiring = ({ hiring }: Pick<Team, 'hiring'>): TeamHiring => (isFeatureOn('teamHiring') ? hiring : undefined) ?? {}

/** How many people the team may have, the chief included. */
export const getSeatLimit = (team: Pick<Team, 'placeId' | 'hiring'>): number =>
  Math.min(getSeats(team), getHiring(team).mostPeople ?? Infinity)

export function getTeamRent(state: Pick<GameState, 'teams'>, accountId: AccountId): number {
  const team = findTeam(state, accountId)
  return team ? (TEAM_PLACES_BY_ID.get(team.placeId)?.rentPerMinute ?? 0) : 0
}

// Money ---------------------------------------------------------------------------------

export function getTeamWorth(state: GameState, { accountId }: Pick<Team, 'accountId'>): number {
  const account = getAccount(state, accountId)
  return account ? getAccountWorth(state, account) : 0
}

/** What the team earned since it opened, after its own costs. */
export const getTeamProfit = (state: GameState, team: Team): number => getTeamWorth(state, team) - team.given

/** The most that the chief pays at once, for one person or with another `share` for something else. */
export const getSpendLimit = (state: GameState, team: Team, share = getHiring(team).spendShare ?? TEAM_SPEND_SHARE): number =>
  Math.min(getAccount(state, team.accountId)?.cash ?? 0, getTeamWorth(state, team) * share)

/** Money between the firm and a team. Below 0 it goes back to the firm. Nothing else may move it. */
export function giveMoney(state: GameState, team: Team, amount: number): GameState {
  const account = getAccount(state, team.accountId)
  const firm = getAccount(state, FIRM_ID)
  if (!account || !firm) return state
  const moved = setAccount(setAccount(state, { ...firm, cash: firm.cash - amount }), { ...account, cash: account.cash + amount })
  return changeTeam(moved, team.id, (t) => ({ ...t, given: t.given + amount }))
}

/** What the firm has to add so that the team can pay this. */
export const getGap = (state: GameState, { accountId }: Pick<Team, 'accountId'>, cost: number): number =>
  Math.max(0, cost - Math.max(0, getAccount(state, accountId)?.cash ?? 0))

/** Why somebody who looks for a job cannot be hired straight into a team. Null if they can. */
export function getTeamHireProblem(state: GameState, team: Team, person: Pick<StaffCandidate, 'role' | 'hireCost'>): string | null {
  if (!canDo(person, 'trade') && !canDo(person, 'advise')) return 'An extra team needs traders and analysts.'
  if (getTeamPeople(state, team).length >= getSeatLimit(team)) return 'Every seat of this team is taken.'
  return getGap(state, team, person.hireCost) > state.accounts.firm.cash ? 'Not enough cash' : null
}

// Minds ---------------------------------------------------------------------------------

/** What a chief was born with. It never changes. */
export function getChiefCharacter({ id }: Pick<StaffMember, 'id'>): Leanings {
  const roll = createRolls(`chief-${id}`)
  const draw = () => CHIEF_CHARACTER * (2 * roll() - 1)
  return { bold: draw(), loyal: draw(), young: draw(), generous: draw() }
}

/** Everything that pulls at a chief: character, what they learned, what the player asks for, and what they want from life. */
export const getChiefLeanings = (state: Pick<GameState, 'lifeGoals'>, chief: StaffMember, { mind }: Pick<Team, 'mind'>): Leanings =>
  addLeanings(getLeanings({ ...getNature(chief), ...getChiefCharacter(chief) }, mind), getGoalLeanings(state, chief.id))

// People --------------------------------------------------------------------------------

/** How good somebody is at the whole job now, in points of skill. */
export function getJobSkill({ role, skills }: Pick<StaffCandidate, 'role' | 'skills'>): number {
  const weights = Object.entries(ROLES[role].scopeWeights.macro) as [StaffSkill, number][]
  return weights.reduce((sum, [skill, weight]) => sum + weight * (skills[skill] ?? 0), 0)
}

export const getBestSkill = ({ skills }: Pick<StaffCandidate, 'skills'>): number => Math.max(0, ...Object.values(skills))

type Judged = Pick<StaffCandidate, 'id' | 'role' | 'skills' | 'potential' | 'traits'>

/** Points that somebody can still grow, hidden part included. */
export const getGrowth = (person: Pick<Judged, 'skills' | 'potential'>): number =>
  Math.max(0, (person.potential?.limit ?? MAX_SKILL) - getBestSkill(person))

/**
 * What somebody is really worth to a team, in points of skill: half of it is what they can do now,
 * and half how far they can get. Nobody sees it. A chief only guesses it, by skill.
 */
export function getPersonWorth(person: Judged, level = 1): number {
  const limit = person.potential?.limit ?? getBestSkill(person)
  const traits = getTraitsWorth(getKnownTraits(person, INSIGHT_FULL_DAYS)) * INVITE_TRAIT_VALUE
  return (getJobSkill(person) + limit) / 2 + traits + (level - 1) * TEAM_LEVEL_WORTH
}

// Story ---------------------------------------------------------------------------------

export const changeTeam = (state: GameState, teamId: number, change: (team: Team) => Team): GameState => ({
  ...state,
  teams: { ...state.teams, list: state.teams.list.map((team) => (team.id === teamId ? change(team) : team)) },
})

/** Writes something into the story of a team. */
export const tell = (state: GameState, teamId: number, event: Omit<TeamEvent, 'tick'>): GameState =>
  changeTeam(state, teamId, (team) => ({ ...team, log: [{ tick: state.tick, ...event }, ...team.log].slice(0, TEAM_LOG_LENGTH) }))
