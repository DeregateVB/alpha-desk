import {
  CHIEF_GAIN_SHARE,
  MAX_SKILL,
  TEAM_BOND,
  TEAM_COURSE_SHARE,
  TEAM_LEAST_WORTH,
  TEAM_OFFER_CHANCE,
  TEAM_OFFER_DAYS,
  TEAM_OFFER_SKILL,
  TEAM_REPLACE_HURDLE,
  CHIEF_REVIEW_DAYS,
  STEP_UP_CHANCE,
  TEAM_STAR_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import type { GameState, StaffCandidate, StaffMember, StaffRole, Team } from '../types/game'
import { stepUp, takeCourse } from './actions'
import { FIRM_ID, getAccount, setAccount } from './accounts'
import { dismiss, findCourses, getMissingRole, meetPeople } from './chiefChoices'
import { decide, type Leanings, type Reason } from './decision'
import { chooseForJob, type Applicant } from './hiring'
import { record } from './journal'
import { explain, followTrust } from './minds'
import { getNature } from './person'
import { getInvestable } from './reserve'
import { createRolls, nextUniform } from './rng'
import { getUsualPlan } from './skillTree'
import { createStaffMember, getEffectiveness, isWorking } from './staffMember'
import {
  changeTeam,
  getBestSkill,
  getChief,
  getChiefCharacter,
  getChiefLeanings,
  getPersonWorth,
  getSeats,
  getSpendLimit,
  getTeamPeople,
  getTeamProfit,
  getTeamWorth,
  tell,
} from './teams'
import { getLeadSkill, getVeteranProblem, isKeen } from './veterans'
import { getFirmWorth } from './worth'

/**
 * What happens in the extra teams, once per market day. Money goes to and fro first. Then people
 * get offers from elsewhere, and now and then the chief looks at the team and does one thing.
 * Chiefs fill a seat with the same `chooseForJob` as boards and CEOs of listed companies.
 */

/** Everything here draws from the luck of the teams. */
function roll(state: GameState): { state: GameState; value: number } {
  const { rngState, value } = nextUniform(state.teams.rngState)
  return { state: setLuck(state, rngState), value }
}

const setLuck = (state: GameState, rngState: number): GameState => ({ ...state, teams: { ...state.teams, rngState } })

/** The same team as it is now. */
const getNow = (state: GameState, id: number): Team | undefined => state.teams.list.find((team) => team.id === id)

// Money ---------------------------------------------------------------------------------

/**
 * The chief gets a part of new gains, and the team as much money as the player allows. This is the
 * only place where money goes between the firm and a team. Nothing is ever sold for it.
 */
export function moveTeamMoney(state: GameState, team: Team): GameState {
  const account = getAccount(state, team.accountId)
  if (!account) return state
  let next = state
  const profit = getTeamProfit(next, team)
  const paid = Math.min(Math.max(0, account.cash), Math.max(0, profit - team.bestProfit) * CHIEF_GAIN_SHARE)
  if (paid > 0) {
    next = setAccount(next, { ...account, cash: account.cash - paid })
    next = changeTeam(next, team.id, (t) => ({ ...t, bestProfit: profit - paid, paidToChief: t.paidToChief + paid }))
  }
  const missing = team.share * getFirmWorth(next) - getTeamWorth(next, team)
  const { firm } = next.accounts
  const cash = getAccount(next, team.accountId)?.cash ?? 0
  // A firm that cannot pay its own costs gives nothing away.
  const free = firm.upkeep.unpaid > 0 ? 0 : getInvestable(next, firm).cash
  const given = missing > 0 ? Math.min(missing, free) : -Math.min(-missing, Math.max(0, cash))
  return given === 0 ? next : giveMoney(next, team, given)
}

/** Below 0 it goes back to the firm. */
export function giveMoney(state: GameState, team: Team, amount: number): GameState {
  const account = getAccount(state, team.accountId)
  const firm = getAccount(state, FIRM_ID)
  if (!account || !firm) return state
  const moved = setAccount(setAccount(state, { ...firm, cash: firm.cash - amount }), { ...account, cash: account.cash + amount })
  return changeTeam(moved, team.id, (t) => ({ ...t, given: t.given + amount }))
}

// Offers from elsewhere -----------------------------------------------------------------

/** What someone does with an offer. A good chief and good spirits keep people. */
function answerOffer(state: GameState, team: Team, member: StaffMember, pull: number): GameState {
  const chief = getChief(state, team)
  const bond = TEAM_BOND.habit + (chief ? TEAM_BOND.chief * getEffectiveness(chief) : 0) + TEAM_BOND.morale * (member.morale - 0.5)
  const nature: Leanings = { ...getNature(member), loyal: 2 * createRolls(`loyal-${member.id}`)() - 1 }
  const { rngState, picked } = decide(
    state.teams.rngState,
    [{ choice: 'go', value: pull - bond, scale: 0.5, isKnown: true, leans: { loyal: -0.5 } }],
    getBestSkill(member),
    nature,
  )
  const next = setLuck(state, rngState)
  if (!picked) return tell(next, team.id, { kind: 'stayed', name: member.name, reason: chief ? `I like to work with ${chief.name}` : 'I feel at home here' })
  return dismiss(tell(next, team.id, { kind: 'left', name: member.name, reason: chief ? 'They pay more, and here nobody listened' : 'Nobody leads us here' }), member)
}

function followOffers(state: GameState, team: Team): GameState {
  let next = state
  const here = new Map(getTeamPeople(state, team).map((member) => [member.id, member]))
  const open = team.offers.filter(({ staffId }) => here.has(staffId))
  for (const { staffId, untilTick, pull } of open) {
    const member = here.get(staffId)
    if (member && untilTick <= state.tick) next = answerOffer(next, team, member, pull)
  }
  const offers = open.filter(({ untilTick }) => untilTick > state.tick)
  return offers.length === team.offers.length ? next : changeTeam(next, team.id, (t) => ({ ...t, offers }))
}

/** The better somebody is, the more often others ask. */
function findOffers(state: GameState, team: Team): GameState {
  let next = state
  for (const member of getTeamPeople(state, team)) {
    if (member.id === team.chiefId || team.offers.some(({ staffId }) => staffId === member.id)) continue
    const luck = roll(next)
    next = luck.state
    if (luck.value >= TEAM_OFFER_CHANCE * (getBestSkill(member) / 60) ** TEAM_OFFER_SKILL) continue
    const pull = roll(next)
    const offer = { staffId: member.id, untilTick: state.tick + TEAM_OFFER_DAYS * TICKS_PER_DAY, pull: pull.value }
    next = tell(changeTeam(pull.state, team.id, (t) => ({ ...t, offers: [...t.offers, offer] })), team.id, { kind: 'offer', name: member.name })
    if (team.starIds.includes(member.id)) next = record(next, { kind: 'teamOffer', subjectId: member.id, label: `${member.name} of ${nameOf(state, team)} thinks about a job elsewhere` })
  }
  return next
}

const nameOf = (state: GameState, team: Team): string => getAccount(state, team.accountId)?.name ?? 'an extra team'

function noteStars(state: GameState, team: Team): GameState {
  const stars = getTeamPeople(state, team).filter((member) => member.id !== team.chiefId && getBestSkill(member) >= TEAM_STAR_SKILL && !team.starIds.includes(member.id))
  return stars.reduce((next, { id, name }) => {
    const noted = tell(changeTeam(next, team.id, (t) => ({ ...t, starIds: [...t.starIds, id] })), team.id, { kind: 'star', name })
    return record(noted, { kind: 'teamStar', subjectId: id, label: `${name} has become a star in ${nameOf(state, team)}` })
  }, state)
}

// The chief -----------------------------------------------------------------------------

/** The words of the chief for a choice. */
const say = (reason: Reason | 'friend', chief: StaffMember, team: Team, usual = 'I think they are good'): string =>
  reason === 'worth' || reason === 'friend' ? usual : explain(reason, getChiefCharacter(chief), team.mind)

/** People whom the chief meets for a job, as long as the team can pay them. */
function meetApplicants(state: GameState, team: Team, role: StaffRole): { state: GameState; applicants: Applicant<StaffCandidate>[] } {
  const { applicants, ...luck } = meetPeople(state.teams, 'team-person', role, getSpendLimit(state, team))
  return { state: { ...state, teams: { ...state.teams, ...luck } }, applicants }
}

/** Pays and seats somebody. They learn on their own, because the player does not lead them. */
function join(state: GameState, team: Team, person: StaffCandidate): GameState {
  const account = getAccount(state, team.accountId)
  if (!account) return state
  const member = { ...createStaffMember(person, team.accountId), skillPlan: getUsualPlan({ role: person.role, line: null }) }
  return { ...setAccount(state, { ...account, cash: account.cash - person.hireCost }), staff: [...state.staff, member] }
}

function fillSeat(state: GameState, team: Team, chief: StaffMember, people: readonly StaffMember[]): GameState {
  const role = getMissingRole(people)
  if (!role) return state
  const { state: met, applicants } = meetApplicants(state, team, role)
  const vacancy = { skill: TEAM_LEAST_WORTH, hurdle: 0, isTaken: false }
  const { rngState, picked, reason } = chooseForJob(met.teams.rngState, vacancy, applicants, getEffectiveness(chief) * MAX_SKILL, getChiefLeanings(state, chief, team))
  const next = setLuck(met, rngState)
  return picked ? tell(join(next, team, picked), team.id, { kind: 'joined', name: picked.name, reason: say(reason, chief, team) }) : next
}

/** Compares one person with others who could have the seat. */
function reviewPerson(state: GameState, team: Team, chief: StaffMember, member: StaffMember): GameState {
  const { state: met, applicants } = meetApplicants(state, team, member.role)
  const vacancy = { skill: getPersonWorth(member, member.level), hurdle: TEAM_REPLACE_HURDLE, isTaken: true }
  const { rngState, picked, reason } = chooseForJob(met.teams.rngState, vacancy, applicants, getEffectiveness(chief) * MAX_SKILL, getChiefLeanings(state, chief, team))
  const next = setLuck(met, rngState)
  if (!picked) return next
  const event = { kind: 'replaced', name: picked.name, other: member.name, reason: say(reason, chief, team) } as const
  return tell(join(dismiss(next, member), team, picked), team.id, event)
}

/** Sends somebody on a course. What it really brings follows from how far they can grow. */
function teach(state: GameState, team: Team, chief: StaffMember, people: readonly StaffMember[]): GameState {
  const options = findCourses(people, getSpendLimit(state, team, TEAM_COURSE_SHARE))
  const { rngState, picked } = decide(state.teams.rngState, options, getEffectiveness(chief) * MAX_SKILL, getChiefLeanings(state, chief, team))
  const next = setLuck(state, rngState)
  if (!picked) return next
  const { member, courseId, skill, name } = picked.choice
  const sent = takeCourse(next, member.id, courseId, skill)
  return sent.ok ? tell(sent.state, team.id, { kind: 'course', name: member.name, other: name, reason: say(picked.reason, chief, team, 'It will help them with the job') }) : next
}

/** A team that has been alone for a while asks the one whom it trusts most, and good people know better who that is. */
function findSuccessor(state: GameState, team: Team): GameState {
  const luck = roll(state)
  const people = getTeamPeople(state, team).filter((member) => getVeteranProblem(state, member) === null)
  if (people.length === 0 || luck.value >= STEP_UP_CHANCE) return luck.state
  const options = people.map((member) => ({
    choice: member.id,
    value: (getLeadSkill(member) + (isKeen(member) ? 10 : 0)) / 100,
    scale: 0.3,
    isKnown: true,
  }))
  const usual = people.reduce((sum, member) => sum + getEffectiveness(member) * MAX_SKILL, 0) / people.length
  const { rngState, picked } = decide(luck.state.teams.rngState, options, usual)
  const next = setLuck(luck.state, rngState)
  const led = picked && stepUp(next, team.id, picked.choice)
  return led?.ok ? led.state : next
}

/** One look of the chief at the team: a free seat comes first, then either a person or a course. */
function review(state: GameState, team: Team): GameState {
  const planned = changeTeam(findOffers(state, team), team.id, (t) => ({ ...t, nextTick: state.tick + CHIEF_REVIEW_DAYS * TICKS_PER_DAY }))
  const chief = getChief(planned, team)
  if (!chief) return findSuccessor(planned, team)
  if (!isWorking(chief)) return planned
  const people = getTeamPeople(planned, team).filter(({ id }) => id !== chief.id)
  if (people.length + 1 < getSeats(team)) return fillSeat(planned, team, chief, people)
  const what = roll(planned)
  if (what.value < 0.5) return teach(what.state, team, chief, people)
  const who = roll(what.state)
  // Nobody loses the seat while on a course that the team has just paid for.
  const present = people.filter(({ study }) => !study)
  const member = present[Math.floor(who.value * present.length)]
  return member ? reviewPerson(who.state, team, chief, member) : who.state
}

const reviewWhenDue = (state: GameState, team: Team): GameState => (team.nextTick <= state.tick ? review(state, team) : state)

/** Each gets the team as the one before left it. */
const STEPS = [followMind, moveTeamMoney, followOffers, noteStars, reviewWhenDue] as const

/** Once per market day. */
export function runTeams(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || state.teams.list.length === 0) return state
  let next = state
  for (const { id } of state.teams.list) {
    for (const step of STEPS) {
      const team = getNow(next, id)
      if (team) next = step(next, team)
    }
  }
  return next
}

function followMind(state: GameState, team: Team): GameState {
  const chief = getChief(state, team)
  return chief ? changeTeam(state, team.id, (t) => ({ ...t, mind: followTrust(getChiefCharacter(chief), t.mind) })) : state
}
