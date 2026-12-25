import { MAX_SKILL, TEAM_MOST_SHARE, TICKS_PER_DAY } from '../data/config'
import { getSkillRank } from '../data/skillRanks'
import { ARCHETYPES_BY_ID } from '../data/staff'
import { TEAM_EVENTS, TEAM_PLACES } from '../data/teams'
import { TEAM_WISHES } from '../data/wishes'
import type { GameState, StaffCandidate, StaffMember, Team, TeamPlace, WishDefinition } from '../types/game'
import { getAccount, getMainStaff } from './accounts'
import { describeCharacter, getDeservedTrust, getTrustReasons, getWish } from './minds'
import { countSeatedStaff, getStaffSlots } from './office'
import { getSalary } from './person'
import { getJobSeekers } from './recruits'
import { getEffectiveness } from './staffMember'
import { getBrought } from './staffReports'
import { canDo } from './staffTasks'
import { getBestSkill, getChief, getChiefCharacter, getSeats, getTeamPeople, getTeamProfit, getTeamWorth, isPlaceOpen } from './teams'
import { getPotentialView, getSkillViews, type PotentialView, type SkillView } from './views/person'

/** What the page about the extra teams shows. */

/** Somebody who could lead a team. */
export interface ChiefOption {
  id: string
  /** Name, rank and what the player should know before picking. */
  label: string
  character: string
  /** 0 for somebody who works for the firm already. */
  hireCost: number
}

export interface TeamPersonView {
  id: string
  name: string
  title: string
  spriteId: string
  level: number
  best: SkillView | undefined
  skills: SkillView[]
  potential: PotentialView | null
  salaryPerMinute: number
  /** What they brought so far, less their wages. */
  contribution: number
  isStar: boolean
  /** Days until they answer an offer from elsewhere. Null without one. */
  offerDays: number | null
}

export interface TeamView {
  id: number
  name: string
  place: TeamPlace
  chief: { id: string; name: string; rank: string; level: number; spriteId: string; character: string } | null
  /** Null without a chief. */
  mind: { wishId: string | null; trust: number; deserved: number; reasons: { label: string; change: number }[] } | null
  wishes: readonly WishDefinition[]
  chiefs: ChiefOption[]
  people: TeamPersonView[]
  /** The one of the chief is among them. */
  seats: { taken: number; all: number }
  money: { worth: number; unused: number; profit: number; toChief: number; share: number; mostShare: number }
  story: { key: string; daysAgo: number; text: string; reason: string | null; tone: 'up' | 'down' | 'mixed' }[]
  /** Whom the player could give to the team. */
  givable: { id: string; name: string }[]
}

export interface TeamsView {
  /** The next place without a team. Null once all have one. */
  offer: { place: TeamPlace; isOpen: boolean; canPay: boolean; chiefs: ChiefOption[] } | null
  teams: TeamView[]
  /** Whether somebody of a team could come to the main one. */
  hasMainSeat: boolean
}

const getRank = (person: StaffMember) => getSkillRank(getEffectiveness(person) * MAX_SKILL).name

const describe = (person: Pick<StaffMember, 'id'>) => describeCharacter(getChiefCharacter(person))

function getChiefOptions(state: GameState): ChiefOption[] {
  const own = getMainStaff(state.staff).filter((member) => canDo(member, 'leadTeam'))
  const seekers = getJobSeekers(state).map(({ person }) => person).filter((person: StaffCandidate) => canDo(person, 'leadTeam'))
  const skill = (person: StaffCandidate | StaffMember) => Math.round(getBestSkill(person))
  return [
    ...own.map((member) => ({
      id: member.id,
      label: `${member.name}, leads your main desk now, best skill ${skill(member)}, level ${member.level}`,
      character: describe(member),
      hireCost: 0,
    })),
    ...seekers.map((person) => ({
      id: person.id,
      label: `${person.name}, looks for a job, best skill ${skill(person)}`,
      character: describe(person),
      hireCost: person.hireCost,
    })),
  ]
}

function getPersonView(state: GameState, team: Team, member: StaffMember): TeamPersonView {
  const skills = getSkillViews(member)
  const offer = team.offers.find(({ staffId }) => staffId === member.id)
  const archetype = ARCHETYPES_BY_ID.get(member.archetypeId)
  return {
    id: member.id,
    name: member.name,
    title: archetype?.name ?? '',
    spriteId: archetype?.spriteId ?? '',
    level: member.level,
    best: skills.reduce<SkillView | undefined>((best, skill) => (best && best.value >= skill.value ? best : skill), undefined),
    skills,
    potential: getPotentialView(state, member.id, member),
    salaryPerMinute: getSalary(member),
    contribution: getBrought(state, member) - member.record.salary,
    isStar: team.starIds.includes(member.id),
    offerDays: offer ? Math.max(1, Math.ceil((offer.untilTick - state.tick) / TICKS_PER_DAY)) : null,
  }
}

function getTeamView(state: GameState, team: Team, place: TeamPlace, chiefs: ChiefOption[]): TeamView {
  const account = getAccount(state, team.accountId)
  const chief = getChief(state, team)
  const character = chief && getChiefCharacter(chief)
  const people = getTeamPeople(state, team)
  return {
    id: team.id,
    name: account?.name ?? 'Extra team',
    place,
    chief: chief
      ? {
          id: chief.id,
          name: chief.name,
          rank: getRank(chief),
          level: chief.level,
          spriteId: ARCHETYPES_BY_ID.get(chief.archetypeId)?.spriteId ?? '',
          character: describe(chief),
        }
      : null,
    mind: character
      ? {
          wishId: getWish(team.mind)?.id ?? null,
          trust: team.mind.trust,
          deserved: getDeservedTrust(character, team.mind),
          reasons: getTrustReasons(character, team.mind),
        }
      : null,
    wishes: TEAM_WISHES,
    chiefs,
    people: people.filter(({ id }) => id !== chief?.id).map((member) => getPersonView(state, team, member)),
    seats: { taken: people.length, all: getSeats(team) },
    money: {
      worth: getTeamWorth(state, team),
      unused: account?.cash ?? 0,
      profit: getTeamProfit(state, team),
      toChief: team.paidToChief,
      share: team.share,
      mostShare: TEAM_MOST_SHARE,
    },
    story: team.log.map((event, index) => ({
      key: `${event.tick}:${team.log.length - index}:${event.name}`,
      daysAgo: Math.floor((state.tick - event.tick) / TICKS_PER_DAY),
      text: TEAM_EVENTS[event.kind].text(event),
      reason: event.reason ?? null,
      tone: TEAM_EVENTS[event.kind].tone,
    })),
    givable: people.length < getSeats(team)
      ? getMainStaff(state.staff).filter((member) => canDo(member, 'trade') || canDo(member, 'advise')).map(({ id, name }) => ({ id, name }))
      : [],
  }
}

export function getTeamsView(state: GameState): TeamsView {
  const chiefs = getChiefOptions(state)
  const place = TEAM_PLACES.find(({ id }) => !state.teams.list.some(({ placeId }) => placeId === id))
  return {
    offer: place ? { place, isOpen: isPlaceOpen(state, place), canPay: state.accounts.firm.cash >= place.cost, chiefs } : null,
    teams: state.teams.list.flatMap((team) => {
      const at = TEAM_PLACES.find(({ id }) => id === team.placeId)
      return at ? [getTeamView(state, team, at, chiefs)] : []
    }),
    hasMainSeat: countSeatedStaff(state) < getStaffSlots(state),
  }
}
