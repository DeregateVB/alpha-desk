import {
  ARMCHAIR_REST,
  INSIGHT_FULL_DAYS,
  INTERVIEW_DAYS,
  INTERVIEW_SKILL_DAYS,
  INTERVIEW_INTERVAL_DAYS,
  MAX_SKILL,
  POTENTIAL_FULL_DAYS,
  POTENTIAL_TALK_DAYS,
  POTENTIAL_TALK_SKILL_DAYS,
  TICKS_PER_DAY,
  TRIAL_INSIGHT,
  TRIAL_TALK_WEIGHT,
  TRIAL_WATCH,
} from '../data/config'
import { KEY_POSTS } from '../data/keyPeople'
import { TRAIT_RARITIES } from '../data/traits'
import type { GameState, InsightState, StaffMember, StaffPotential, StartupPerson, Trait } from '../types/game'
import { getApplicants, getCeoCandidates } from './candidates'
import { decide, judge } from './decision'
import { getMainCompany } from './factory'
import { record } from './journal'
import { hasAbility } from './abilities'
import { getTalkWeight } from './hrTime'
import { getKeyPeople, getKeyPotential, getSeats, MANAGER_SLOT } from './keyPeople'
import { CEO_ROLE } from './management'
import { rollMoment } from './moments'
import { OFFICE_ACCOUNTS } from './office'
import { getPersonModifiers } from './person'
import { getPotentialShare, isGemShown, judgePotential } from './potential'
import { getJobSeekers } from './recruits'
import { noteFound } from './staffReports'
import { getSubsidiaries } from './subsidiaries'
import { findPostHolder, getEffectiveness, isWorking } from './staffMember'
import { isFeatureOn } from './switches'
import { getBornTraits, getKnownTraits, getTraitsWorth, type Born } from './traits'
import { canDo } from './staffTasks'
import { isOnTrial } from './trial'

/**
 * How well the player knows each person. It is one number, counted in days of working
 * together, and everything hidden about people only asks for it: which traits show, and
 * how narrow the guess of their potential is. Working raises it by itself. Whoever knows
 * people raises it with talks, also for those who only look for a job.
 */

export const createInsight = (seed: number): InsightState => ({
  days: {},
  watched: {},
  opinions: {},
  // Mixed, so that talks do not follow the same numbers as the market.
  rngState: (seed ^ 0x6c8e9cf5) >>> 0,
})

/** Days that someone is known for. Without this feature nobody has secrets. */
export const getInsight = ({ insight }: Pick<GameState, 'insight'>, id: string): number =>
  isFeatureOn('hiddenSides') ? (insight.days[id] ?? 0) : INSIGHT_FULL_DAYS

/** From 0 for a stranger to 1 for someone without secrets. */
export const getInsightShare = (state: Pick<GameState, 'insight'>, id: string): number =>
  Math.min(1, getInsight(state, id) / INSIGHT_FULL_DAYS)

/**
 * The person as the player knows them. Whatever shows numbers about somebody asks this, or
 * the numbers would give away what is still hidden.
 */
export const asKnown = <T extends Pick<Born, 'id' | 'traits'>>(state: Pick<GameState, 'insight'>, person: T): T => ({
  ...person,
  traits: getKnownTraits(person, getInsight(state, person.id)).map(({ id }) => id),
})

// Who there is ---------------------------------------------------------------------------

interface Subject extends Born {
  name: string
  /** How much a talk with them matters next to others. */
  weight: number
  isEmployed: boolean
  potential: StaffPotential | null
}

/** People at work cannot hide for long anyway. */
const AT_WORK = { weight: 0.5, isEmployed: true }
const WAITING = { weight: 1, isEmployed: false }
/** Soon it is too late to find out. */
const LEAVING = { weight: 1.5, isEmployed: false }

const getFirmPeople = (state: GameState): Subject[] =>
  state.staff.map((member) => ({
    ...member,
    ...AT_WORK,
    ...(isOnTrial(state, member.id) && { weight: AT_WORK.weight * TRIAL_TALK_WEIGHT }),
  }))

const getCompanyPeople = (state: GameState): Subject[] => {
  const factory = getMainCompany(state)?.factory
  return [
    ...(factory ? getKeyPeople(factory) : []),
    ...getSubsidiaries(state).flatMap(({ company }) => company.management?.ceo ?? []),
  ].map((person) => ({ ...person, ...AT_WORK, potential: person.potential ?? null }))
}

/** In the garage everyone works side by side. What they were born with only counts in a factory. */
const getStartupPeople = ({ startup }: GameState): readonly StartupPerson[] => startup?.people ?? []

const getFirmSeekers = (state: GameState): Subject[] =>
  getJobSeekers(state).map(({ person, leavesTick }) => ({
    ...person,
    potential: person.potential ?? null,
    ...(leavesTick === null ? WAITING : LEAVING),
  }))

/** Leaders of regions apply far away, so nobody at the plants gets to talk to them. */
const getCompanySeekers = (state: GameState): Subject[] => {
  const known = new Set(getCompanyPeople(state).map(({ id }) => id))
  const bySlot = [MANAGER_SLOT, ...KEY_POSTS.map(({ id }) => id)].flatMap((slot) =>
    getApplicants(state, slot).map((person) => ({ ...person, role: slot })),
  )
  return [...bySlot, ...getCeoCandidates(state).map((person) => ({ ...person, role: CEO_ROLE }))]
    .filter(({ id }) => !known.has(id))
    .map((person) => ({ ...person, potential: getKeyPotential(person), ...WAITING }))
}

// Who finds out --------------------------------------------------------------------------

interface Judge {
  id: string
  name: string
  skill: number
  /** How much more comes out of each talk because of their perks. */
  mult: number
  subjects: Subject[]
}

export const getHrManager = (state: GameState): StaffMember | undefined =>
  findPostHolder(state, 'meetPeople', OFFICE_ACCOUNTS)

/** Everyone whose job it is to know people. Each talks to people of their own path only. */
const JUDGES: readonly ((state: GameState) => Judge | undefined)[] = [
  (state) => {
    const manager = getHrManager(state)
    return (
      manager && {
        id: manager.id,
        name: manager.name,
        skill: Math.min(MAX_SKILL, getEffectiveness(manager) * MAX_SKILL),
        mult: getPersonModifiers(manager).insightMult,
        subjects: [...getFirmSeekers(state), ...getFirmPeople(state)].map((subject) => ({
          ...subject,
          weight: subject.weight * getTalkWeight(state, manager, subject.id, subject.isEmployed),
        })),
      }
    )
  },
  (state) => {
    const factory = getMainCompany(state)?.factory
    const hiring = (factory ? getSeats(factory) : [])
      .map(({ person }) => person)
      .filter((person) => canDo(person, 'meetWorkers'))
      .sort((a, b) => b.skill - a.skill)[0]
    return (
      hiring && {
        id: hiring.id,
        name: hiring.name,
        skill: hiring.skill,
        mult: getPersonModifiers(hiring).insightMult,
        subjects: [...getCompanySeekers(state), ...getCompanyPeople(state)],
      }
    )
  },
]

// What happens ---------------------------------------------------------------------------

/** Something came out. Of people who only look for a job, only what makes them special. */
function tell(state: GameState, { id, name, isEmployed }: Subject, trait: Trait): GameState {
  const { worth } = TRAIT_RARITIES[trait.rarity]
  if (!isEmployed && worth < 1) return state
  return record(state, {
    kind: worth < 0 ? 'flawShown' : 'talentShown',
    subjectId: id,
    label: `${name}: ${trait.name}`,
  })
}

function getToKnow(state: GameState, subject: Subject, days: number): GameState {
  const { id } = subject
  const before = getInsight(state, id)
  if (before >= INSIGHT_FULL_DAYS) return state
  const after = Math.min(INSIGHT_FULL_DAYS, before + days)
  const born = { id, traits: getBornTraits(subject) }
  const known = getKnownTraits(born, before)
  const found = getKnownTraits(born, after).filter((trait) => !known.includes(trait))
  const insight = { ...state.insight, days: { ...state.insight.days, [id]: after } }
  return found.reduce((s, trait) => tell(s, subject, trait), { ...state, insight })
}

/** Somebody shows how far they can still grow. It takes hours, and nobody can say it on the first day. */
function watch(state: GameState, { id, name, potential }: Pick<Subject, 'id' | 'name' | 'potential'>, days: number): GameState {
  const before = getPotentialShare(state, id)
  if (before >= 1) return state
  const watched = Math.min(POTENTIAL_FULL_DAYS, (state.insight.watched[id] ?? 0) + days)
  const next = { ...state, insight: { ...state.insight, watched: { ...state.insight.watched, [id]: watched } } }
  const isNew = !isGemShown(potential, before) && isGemShown(potential, getPotentialShare(next, id))
  return isNew ? record(next, { kind: 'gemShown', subjectId: id, label: `${name}: a hidden gem, rank S` }) : next
}

/** What is still hidden about someone, good minus bad. */
export function getHiddenWorth(state: GameState, person: Born): number {
  const born = { id: person.id, traits: getBornTraits(person) }
  const worthAfter = (days: number) => getTraitsWorth(getKnownTraits(born, days))
  return worthAfter(INSIGHT_FULL_DAYS) - worthAfter(getInsight(state, person.id))
}

/** What one talk is worth, in days of working together. */
export const getTalkDays = (skill: number, mult: number): number =>
  (INTERVIEW_DAYS + (INTERVIEW_SKILL_DAYS * skill) / MAX_SKILL) * mult

/** The same for how far somebody can grow. */
export const getPotentialTalkDays = (skill: number, mult: number): number =>
  (POTENTIAL_TALK_DAYS + (POTENTIAL_TALK_SKILL_DAYS * skill) / MAX_SKILL) * mult

/**
 * How much there is to find out about someone, from 0 to 1. How far they can grow only shows
 * at work, so nobody spends all day on it with people who just look for a job.
 */
const getSecrecy = (state: GameState, { id, potential, isEmployed }: Subject): number =>
  Math.max(1 - getInsightShare(state, id), potential && isEmployed ? 1 - getPotentialShare(state, id) : 0)

const countKnown = (state: GameState, subject: Subject): number =>
  getKnownTraits({ id: subject.id, traits: getBornTraits(subject) }, getInsight(state, subject.id)).length

/** A talk in a good chair is a break as well. */
function sitDown(state: GameState, managerId: string, id: string): GameState {
  const manager = state.staff.find((member) => member.id === managerId)
  if (!manager || !hasAbility(manager, 'armchair')) return state
  const staff = state.staff.map((member) =>
    member.id === id ? { ...member, burnout: Math.max(0, member.burnout - ARMCHAIR_REST) } : member,
  )
  return { ...state, staff }
}

/** One talk. Skill sets how much comes out, and how well the rest is judged. */
function talk(state: GameState, { id, name, skill, mult, subjects }: Judge): GameState {
  const options = subjects
    .filter((subject) => subject.id !== id && getSecrecy(state, subject) > 0)
    .map((subject) => ({
      choice: subject,
      value: subject.weight * getSecrecy(state, subject),
      scale: 1,
    }))
  const { picked, rngState } = decide(state.insight.rngState, options, skill)
  const luck = { ...state, insight: { ...state.insight, rngState } }
  if (!picked) return luck
  const { choice } = picked
  const { state: after, happens } = rollMoment(luck, id, 'heartToHeart')
  const days = getTalkDays(skill, mult)
  const heard = getToKnow(after, choice, happens ? INSIGHT_FULL_DAYS : days)
  const told = noteFound(heard, id, countKnown(heard, choice) - countKnown(after, choice))
  const rested = sitDown(told, id, choice.id)
  const next = watch(rested, choice, getPotentialTalkDays(skill, mult))
  const guess = judge(rngState, getHiddenWorth(next, choice), 1, skill)
  const { potential } = choice
  const opinion = {
    by: name,
    worth: guess.estimate,
    ...(potential && { limit: judgePotential(id, skill, choice.id, potential.limit) }),
  }
  const opinions = { ...next.insight.opinions, [choice.id]: opinion }
  return { ...next, insight: { ...next.insight, opinions, rngState: guess.rngState } }
}

/** People who are gone take what was known about them along. */
function forget(state: GameState): GameState {
  const { days, watched, opinions } = state.insight
  const here = new Set([
    ...[getFirmPeople, getCompanyPeople, getFirmSeekers, getCompanySeekers].flatMap((list) =>
      list(state).map(({ id }) => id),
    ),
    ...getStartupPeople(state).map(({ id }) => id),
  ])
  const keep = <T>(entries: Readonly<Record<string, T>>) =>
    Object.fromEntries(Object.entries(entries).filter(([id]) => here.has(id)))
  return { ...state, insight: { ...state.insight, days: keep(days), watched: keep(watched), opinions: keep(opinions) } }
}

/** One day of working together. Also goes on in AFK mode, because it harms nobody. */
export function workTogether(state: GameState): GameState {
  if (!isFeatureOn('hiddenSides')) return state
  const resting = new Set(state.staff.filter((member) => !isWorking(member)).map(({ id }) => id))
  const next = [...getFirmPeople(state), ...getCompanyPeople(state)]
    .filter(({ id }) => !resting.has(id))
    .reduce((s, subject) => {
      // Everyone keeps an eye on somebody new.
      const isNew = isOnTrial(state, subject.id)
      return watch(getToKnow(s, subject, isNew ? TRIAL_INSIGHT : 1), subject, isNew ? TRIAL_WATCH : 1)
    }, state)
  return getStartupPeople(state).reduce((s, person) => watch(s, person, 1), next)
}

/** Once per market day: people show more of themselves, and now and then somebody asks. */
export function updateInsight(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const next = workTogether(state)
  if (state.tick % (INTERVIEW_INTERVAL_DAYS * TICKS_PER_DAY) !== 0) return next
  return forget(
    JUDGES.reduce((s, findJudge) => {
      const found = findJudge(s)
      return found ? talk(s, found) : s
    }, next),
  )
}

/** For a save from before anything was hidden: nobody who works here hides something now. */
export function knowEveryone(state: GameState): GameState {
  const people = [...getFirmPeople(state), ...getCompanyPeople(state)]
  const all = (amount: number) => Object.fromEntries(people.map(({ id }) => [id, amount]))
  return { ...state, insight: { ...state.insight, days: all(INSIGHT_FULL_DAYS), watched: all(POTENTIAL_FULL_DAYS) } }
}
