import { MAX_SKILL, TEAM_MOST_SHARE, TEAM_SPEND_CHOICES, TEAM_SPEND_SHARE, TEAM_STORY_DAYS, TICKS_PER_DAY, VETERAN_LEVELS } from '../data/config'
import { getSkillRank } from '../data/skillRanks'
import { ARCHETYPES_BY_ID } from '../data/staff'
import { TEAM_EVENTS, TEAM_PLACES } from '../data/teams'
import { TEAM_WISHES } from '../data/wishes'
import type { GameState, StaffCandidate, StaffMember, Team, TeamEvent, TeamPlace, WishDefinition } from '../types/game'
import { getAccount, getMainStaff, isTeamAccount } from './accounts'
import { describeCharacter, getDeservedTrust, getTrustReasons, getWish } from './minds'
import { countSeatedStaff, getStaffSlots } from './office'
import { getSalary } from './person'
import { getJobSeekers } from './recruits'
import { getEffectiveness } from './staffMember'
import { getBrought } from './staffReports'
import { getRuleName } from './automationRule'
import { getTeamRuleViews } from './teamRules'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { getAccountName, getBestSkill, getChief, getChiefCharacter, getHiring, getSeatLimit, getSeats, getTeamPeople, getTeamProfit, getTeamWorth, isPlaceOpen } from './teams'
import { getLeadGuess, getVeteranProblem, isKeen } from './veterans'
import { getPotentialView, getSkillViews, type PotentialView, type SkillView } from './views/person'

/** What the page about the extra teams shows. */

/** Who can lead a team, in the order of the list. */
export const CHIEF_GROUPS = [
  { id: 'leader', label: 'Desk leaders of your firm' },
  { id: 'seeker', label: 'Looking for a job' },
  { id: 'veteran', label: 'Traders and analysts who would change their job' },
] as const

/** Somebody who could lead a team. */
export interface ChiefOption {
  id: string
  group: (typeof CHIEF_GROUPS)[number]['id']
  /** Name, rank and what the player should know before picking. */
  label: string
  character: string
  /** What else changes with them. Null for a desk leader. */
  note: string | null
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

interface StoryPart {
  key: string
  text: string
  reason: string | null
}

/** One thing that happened, or several of the same kind within a while. */
export interface TeamStoryLine extends StoryPart {
  daysAgo: number
  tone: 'up' | 'down' | 'mixed'
  /** All of them one by one. Empty for a single thing. */
  parts: StoryPart[]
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
  story: TeamStoryLine[]
  /** What the player lets the chief do about people. Null while that is switched off. */
  hiring: { isByPlayer: boolean; spendShare: number; spendChoices: readonly number[]; mostPeople: number } | null
  /** Where the chief could go. Empty while that is switched off, or without a chief. */
  chiefMoves: { teamId: number | null; label: string; problem: string | null }[]
  /** Whom the player could give to the team. */
  givable: { id: string; name: string }[]
  /** What the chief made of each rule of the house. Empty while there are none, or while that is switched off. */
  rules: { id: string; name: string; on: boolean; why: string; runs: number }[]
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

/** The most promising first, as far as the player can know. */
const getVeteranOptions = (state: GameState): ChiefOption[] =>
  state.staff
    .filter((member) => getVeteranProblem(state, member) === null)
    .map((member) => ({ member, ...getLeadGuess(state, member) }))
    .sort((a, b) => b.low + b.high - a.low - a.high)
    .map(({ member, low, high }) => {
      const range = low === high ? `${low}` : `${low} to ${high}`
      const team = isTeamAccount(member.accountId) ? `, ${getAccountName(state, member.accountId)}` : ''
      const title = (ARCHETYPES_BY_ID.get(member.archetypeId)?.name ?? '').toLowerCase()
      const mood = isKeen(member) ? 'Would love to lead' : 'Would rather keep the old job, and will be in a worse mood'
      const levels = member.otherJob ? `Led a team before and goes on at level ${member.otherJob.level}` : `Starts at level ${Math.max(1, Math.floor(member.level * VETERAN_LEVELS))}, because half of what they learned helps here`
      return {
        id: member.id,
        group: 'veteran',
        label: `${member.name}, ${title}${team}, level ${member.level}, leads with ${range}`,
        character: describe(member),
        note: `${mood}. ${levels}. Stops ${canDo(member, 'trade') ? 'trading' : 'advising'} while leading, and can go back to it later.`,
        hireCost: 0,
      }
    })

function getChiefOptions(state: GameState): ChiefOption[] {
  const own = getMainStaff(state.staff).filter((member) => canDo(member, 'leadTeam'))
  const seekers = getJobSeekers(state).map(({ person }) => person).filter((person: StaffCandidate) => canDo(person, 'leadTeam'))
  const skill = (person: StaffCandidate | StaffMember) => Math.round(getBestSkill(person))
  return [
    ...own.map((member) => ({
      id: member.id,
      group: 'leader' as const,
      note: null,
      label: `${member.name}, leads your main desk now, best skill ${skill(member)}, level ${member.level}`,
      character: describe(member),
      hireCost: 0,
    })),
    ...seekers.map((person) => ({
      id: person.id,
      group: 'seeker' as const,
      note: null,
      label: `${person.name}, looks for a job, best skill ${skill(person)}`,
      character: describe(person),
      hireCost: person.hireCost,
    })),
    ...getVeteranOptions(state),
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

/** Newest first. Several of the same kind are one line where the newest of them was, so the rest is not buried. */
export function getStory(log: readonly TeamEvent[], tick: number): TeamStoryLine[] {
  const batches: TeamEvent[][] = []
  for (const event of log) {
    const batch = TEAM_EVENTS[event.kind].many && batches.find(([newest]) => newest?.kind === event.kind && newest.tick - event.tick <= TEAM_STORY_DAYS * TICKS_PER_DAY)
    if (batch) batch.push(event)
    else batches.push([event])
  }
  const number = new Map(log.map((event, index) => [event, log.length - index]))
  const describeOne = (event: TeamEvent): StoryPart => ({
    key: `${event.tick}:${number.get(event)}:${event.name}`,
    text: TEAM_EVENTS[event.kind].text(event),
    reason: event.reason ?? null,
  })
  return batches.flatMap((batch): TeamStoryLine[] => {
    const [newest] = batch
    if (!newest) return []
    const { tone, many } = TEAM_EVENTS[newest.kind]
    const line = { ...describeOne(newest), tone, daysAgo: Math.floor((tick - newest.tick) / TICKS_PER_DAY) }
    return batch.length > 1 && many
      ? [{ ...line, text: many(batch.length), reason: null, parts: batch.map(describeOne) }]
      : [{ ...line, parts: [] }]
  })
}

function getHiringView(team: Team): TeamView['hiring'] {
  if (!isFeatureOn('teamHiring')) return null
  const { isByPlayer = false, spendShare = TEAM_SPEND_SHARE } = getHiring(team)
  return { isByPlayer, spendShare, spendChoices: TEAM_SPEND_CHOICES, mostPeople: getSeatLimit(team) }
}

function getChiefMoves(state: GameState, team: Team): TeamView['chiefMoves'] {
  if (!isFeatureOn('teamHiring') || !getChief(state, team)) return []
  const others = state.teams.list.filter(({ id }) => id !== team.id).map((other) => {
    const chief = getChief(state, other)
    const name = getAccountName(state, other.accountId)
    const isFull = !chief && getTeamPeople(state, other).length >= getSeats(other)
    return { teamId: other.id, label: chief ? `Swap with ${chief.name} of ${name}` : `Send to ${name}`, problem: isFull ? 'No free seat there' : null }
  })
  const hasSeat = countSeatedStaff(state) < getStaffSlots(state)
  return [{ teamId: null, label: 'Back to your main team', problem: hasSeat ? null : 'Your main team has no free seat' }, ...others]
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
    story: getStory(team.log, state.tick),
    hiring: getHiringView(team),
    chiefMoves: getChiefMoves(state, team),
    rules: chief && isFeatureOn('teamRules') ? getTeamRuleViews(state, team.accountId).map(({ rule, ...view }) => ({ ...view, name: getRuleName(rule) })) : [],
    givable: people.length < getSeatLimit(team)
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
