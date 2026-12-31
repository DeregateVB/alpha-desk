import {
  INSIGHT_FULL_DAYS,
  INVITE_SCALE,
  INVITE_TRAIT_VALUE,
  MAX_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import {
  FIRST_NAMES,
  LAST_NAMES,
  RECRUIT_ARRIVAL_DAYS,
  RECRUIT_GROWTH,
  RECRUIT_GROWTH_RARITY,
  RECRUIT_HIRE_COST,
  RECRUIT_HOLD_DAYS,
  RECRUIT_HOLDS,
  RECRUIT_OTHER_SKILL,
  RECRUIT_POOL_SIZE,
  RECRUIT_PRIMARY_SKILL,
  RECRUIT_SALARY,
  RECRUIT_STAY_DAYS,
  SCOUT_VALUE,
} from '../data/recruits'
import { ROLES } from '../data/roles'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { AccountId, GameState, Recruit, RecruitsState, StaffCandidate, StaffMember, StaffRole, StaffSkills } from '../types/game'
import { FIRM_ID, getMainStaff } from './accounts'
import { findWaiting } from './applicants'
import { startCounting } from './briefing'
import { decide, type Option } from './decision'
import { getFirmSearch, getRecruitCeiling, getGuests, getNextOpenDay, getSkillLift, getSupplyGrowth, isOpenDay, type FirmSearch } from './hiringPool'
import { record } from './journal'
import { nextUniform } from './rng'
import { getHunterAsCandidate, getHunters, removeHunter } from './rivals'
import { noteInvited } from './staffReports'
import { getFirstPlan } from './skillTree'
import { createStaffMember, getEffectiveness, isWorking } from './staffMember'
import { isFeatureOn, isOn } from './switches'
import { getSearch } from './hrTime'
import { drawTraits, findStarTrait, getKnownTraits, getTraitPriceMult, getTraitStayMult, getTraitsWorth } from './traits'

/**
 * Who can be hired: the people of `applicants.ts`, and recruits who come and go.
 * Everything about a recruit is decided when they arrive. The recruits have their
 * own random numbers, so they never change what happens on the market.
 */

const ARCHETYPES = [...ARCHETYPES_BY_ID.values()].filter(({ firstJob }) => !firstJob)

/** Decides everything about one new person, the hidden parts included. */
function createRecruit(
  rngState: number,
  number: number,
  tick: number,
  archetypes = ARCHETYPES,
  best: { min: number; max: number } = RECRUIT_PRIMARY_SKILL,
  id = `recruit-${number}`,
  /** How far the supply has grown, see `hiringPool.ts`. */
  growth = 0,
  { ceiling = MAX_SKILL, stars = 1 }: { ceiling?: number; stars?: number } = {},
) {
  const roll = (): number => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const between = ({ min, max }: { min: number; max: number }, share = roll()) =>
    Math.round(min + (max - min) * share)
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)] as T

  const archetype = pick(archetypes)
  const share = roll()
  const born = between(best, share)
  const primary = Math.min(MAX_SKILL - RECRUIT_GROWTH.min, born + getSkillLift(growth, share))
  const skills: StaffSkills = {}
  for (const skill of ROLES[archetype.role].skills) {
    // Nobody is better at a side skill than at their own job.
    skills[skill] =
      skill === archetype.primarySkill ? primary : Math.min(primary, between(RECRUIT_OTHER_SKILL))
  }
  const priceAt = ({ base, perSkill, exponent }: typeof RECRUIT_HIRE_COST | typeof RECRUIT_SALARY) =>
    base + perSkill * (primary / 50) ** exponent

  const drawn = drawTraits(rngState, archetype.role, stars)
  rngState = drawn.rngState

  const person: StaffCandidate = {
    id,
    role: archetype.role,
    archetypeId: archetype.id,
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    skills,
    hireCost: Math.round((priceAt(RECRUIT_HIRE_COST) * getTraitPriceMult({ id, traits: drawn.traits })) / 50) * 50,
    salaryPerMinute: Math.round(priceAt(RECRUIT_SALARY)),
    potential: {
      // A better start is no greater talent.
      // The ceiling never leaves somebody without room to grow.
      limit: Math.min(MAX_SKILL, Math.max(primary + RECRUIT_GROWTH.min, Math.min(ceiling, born + between(RECRUIT_GROWTH, roll() ** RECRUIT_GROWTH_RARITY)))),
      guessAt: roll(),
    },
    traits: drawn.traits,
  }
  const stayDays = Math.round(between(RECRUIT_STAY_DAYS) * getTraitStayMult(person))
  const recruit: Recruit = { person, leavesTick: tick + stayDays * TICKS_PER_DAY }
  return { rngState, recruit }
}

/** Somebody of this job whom only the chief of an extra team meets. They never wait in the pool of the player. */
export function meetPerson(rngState: number, id: string, role: StaffRole, best?: { min: number; max: number }): { rngState: number; person: StaffCandidate } {
  const { rngState: after, recruit } = createRecruit(rngState, 0, 0, ARCHETYPES.filter((archetype) => archetype.role === role), best, id)
  return { rngState: after, person: recruit.person }
}

/** How a new game finds its first people. */
const byChance = (): FirmSearch => ({ manager: undefined, picks: 1, arrivalDays: RECRUIT_ARRIVAL_DAYS, poolSize: RECRUIT_POOL_SIZE, growth: 0, ceiling: getRecruitCeiling(0), stars: 1, scout: null })

/**
 * Without an HR manager whoever happens to come by applies. With one, several people ask,
 * and the manager invites the one with the most in them, as far as they can tell.
 */
function findRecruit(recruits: RecruitsState, tick: number, staff: GameState['staff'], { manager: inviter, picks, growth, ceiling, stars, scout }: FirmSearch) {
  const meet = (rngState: number) => {
    if (!scout) return createRecruit(rngState, recruits.nextNumber, tick, undefined, undefined, undefined, growth, { ceiling, stars })
    const luck = nextUniform(rngState)
    const asked = luck.value < scout.chance ? ARCHETYPES.filter(({ role }) => role === scout.role) : []
    return createRecruit(luck.rngState, recruits.nextNumber, tick, asked.length > 0 ? asked : undefined, undefined, undefined, growth, { ceiling, stars })
  }
  const first = meet(recruits.rngState)
  if (!inviter) return first
  let { rngState } = first
  const options = Array.from({ length: picks }, (_, i): Option<Recruit> => {
    const next = i === 0 ? first : meet(rngState)
    rngState = next.rngState
    return { choice: next.recruit, value: getPromise(next.recruit.person, staff) + (next.recruit.person.role === scout?.role ? SCOUT_VALUE : 0), scale: INVITE_SCALE }
  })
  const { picked, rngState: after } = decide(rngState, options, getEffectiveness(inviter) * MAX_SKILL)
  return { rngState: after, recruit: picked?.choice ?? first.recruit }
}

/** Nobody applies for a job that has nothing to do yet. */
const isNeeded = ({ role }: StaffCandidate, staff: GameState['staff']): boolean =>
  staff.length >= (ROLES[role].fromTeam ?? 0)

/** What someone has in them, hidden sides included. Nobody needs a second one for a post. */
export function getPromise(person: StaffCandidate, staff: GameState['staff']): number {
  if (ROLES[person.role].isPost && getMainStaff(staff).some(({ role }) => role === person.role)) return 0
  if (!isNeeded(person, staff)) return 0
  const skill = Math.max(...Object.values(person.skills))
  const traits = getKnownTraits(person, INSIGHT_FULL_DAYS)
  return (skill + (person.potential?.limit ?? skill)) / 2 + getTraitsWorth(traits) * INVITE_TRAIT_VALUE
}

function addRecruit(recruits: RecruitsState, tick: number, staff: GameState['staff'] = [], search = byChance()): RecruitsState {
  const { rngState, recruit } = findRecruit(recruits, tick, staff, search)
  return {
    ...recruits,
    rngState,
    nextNumber: recruits.nextNumber + 1,
    nextArrivalTick: tick + Math.round(search.arrivalDays * TICKS_PER_DAY),
    pool: [...recruits.pool, recruit],
  }
}

/** A full pool, for a new game or a save from before recruits. */
export function createRecruits(seed: number, tick: number): RecruitsState {
  // Mixed, so that recruits do not follow the same numbers as the market.
  let recruits: RecruitsState = {
    rngState: (seed ^ 0x5bd1e995) >>> 0,
    nextNumber: 1,
    nextArrivalTick: tick,
    pool: [],
  }
  while (recruits.pool.length < RECRUIT_POOL_SIZE) recruits = addRecruit(recruits, tick)
  return recruits
}

/** Somebody new joins the pool. A guest only stays until the next open day, and nobody else waits longer for it. */
function welcome(state: GameState, search: FirmSearch, isGuest = false): GameState {
  const { nextArrivalTick } = state.recruits
  let recruits = addRecruit(state.recruits, state.tick, state.staff, search)
  const added = recruits.pool.at(-1)
  if (!added) return state
  if (isGuest) recruits = { ...recruits, nextArrivalTick, pool: [...recruits.pool.slice(0, -1), { ...added, leavesTick: getNextOpenDay(state.tick) }] }
  const { person } = added
  const next = { ...state, recruits }
  const noted = search.manager ? noteInvited(next, person.id, search.manager.id) : next
  const star = findStarTrait(person)
  return star ? record(noted, { kind: 'starRecruit', subjectId: person.id, label: `${person.name} is looking for a job: ${star.name}` }) : noted
}

/** An ad: everybody makes room for new people at once, except for those who should stay. The caller pays. */
export function replaceRecruits(state: GameState): GameState {
  const { nextArrivalTick, pool } = state.recruits
  const search = getFirmSearch(state)
  let next: GameState = { ...state, recruits: { ...state.recruits, pool: pool.filter(({ isPinned, isHeld }) => isPinned || isHeld) } }
  while (next.recruits.pool.length < search.poolSize) next = welcome(next, search)
  return { ...next, recruits: { ...next.recruits, nextArrivalTick } }
}

/** Once per market day: people who found another job leave, and new ones arrive. */
export function updateRecruits(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  let { recruits } = state
  const pool = recruits.pool.filter(({ leavesTick }) => leavesTick > state.tick)
  if (pool.length < recruits.pool.length) recruits = { ...recruits, pool }
  const search = getFirmSearch(state)
  if (isOpenDay(state.tick) && getGuests(search.growth) > 0) {
    return Array.from({ length: getGuests(search.growth) }).reduce<GameState>((next) => welcome(next, search, true), { ...state, recruits })
  }
  if (pool.length < search.poolSize && state.tick >= recruits.nextArrivalTick) return welcome({ ...state, recruits }, search)
  return recruits === state.recruits ? state : { ...state, recruits }
}

/** Meets several people who look for a job. The one with the most in them joins the others, also if there are many. */
export function inviteBest(state: GameState, picks: number): { state: GameState; person: StaffCandidate } {
  let { rngState, nextNumber } = state.recruits
  const met = Array.from({ length: Math.max(1, picks) }, () => {
    const { recruit, rngState: after } = createRecruit(rngState, nextNumber, state.tick, undefined, undefined, undefined, getSupplyGrowth(state))
    rngState = after
    return recruit
  })
  const best = met.reduce((a, b) => (getPromise(b.person, state.staff) > getPromise(a.person, state.staff) ? b : a))
  nextNumber++
  const recruits = { ...state.recruits, rngState, nextNumber, pool: [...state.recruits.pool, best] }
  return { state: { ...state, recruits }, person: best.person }
}

export interface JobSeeker {
  person: StaffCandidate
  /** Null for those of `applicants.ts`, who are in no hurry. */
  leavesTick: number | null
}

/** Everyone who can be hired now. The only list the actions and the UI read. */
export function getJobSeekers(state: GameState): JobSeeker[] {
  const hunters = getHunters(state)
  // Somebody with a past keeps what they have learned, so their entry replaces the usual one.
  const elsewhere = [...hunters.map(({ member }) => member), ...state.rivals.list.flatMap(({ firm }) => firm.staff)]
  const gone = new Set((isFeatureOn('rivals') ? elsewhere : []).map(({ id }) => id))
  const hired = new Set(state.staff.map(({ id }) => id))
  return [
    ...hunters.map((hunter) => ({ person: getHunterAsCandidate(hunter), leavesTick: hunter.untilTick })),
    ...findWaiting(state, [...gone, ...hired]).map((person) => ({ person, leavesTick: null })),
    ...(isFeatureOn('recruits') ? state.recruits.pool : []),
  ].filter(({ person }) => !hired.has(person.id) && isOn('role', person.role) && isNeeded(person, state.staff))
}

export interface RecruitHold {
  /** Who would ask them. */
  manager: StaffMember
  /** Days that they would wait longer. */
  days: number
  /** Why it is not possible now. */
  problem: string | null
}

/** Whether the HR manager can ask somebody to wait. Null without one, and for everybody who is in no hurry. */
export function getRecruitHold(state: GameState, id: string): RecruitHold | null {
  const { manager } = getSearch(state)
  const recruit = state.recruits.pool.find(({ person }) => person.id === id)
  if (!manager || !recruit || !isFeatureOn('recruits') || !isFeatureOn('recruitHold')) return null
  const { min, max } = RECRUIT_HOLD_DAYS
  const days = Math.round(min + (max - min) * Math.min(1, getEffectiveness(manager)))
  const held = state.recruits.pool.filter(({ isHeld }) => isHeld).length
  const problem = recruit.isHeld
    ? 'Waits for you already.'
    : !isWorking(manager)
      ? `${manager.name} is resting.`
      : held >= RECRUIT_HOLDS
        ? `${held} people wait for you already.`
        : null
  return { manager, days, problem }
}

/** Takes someone who was hired out of the pool. Their place is filled later. */
export function removeRecruit(state: GameState, id: string): GameState {
  const pool = state.recruits.pool.filter(({ person }) => person.id !== id)
  if (pool.length === state.recruits.pool.length) return state
  const nextArrivalTick = Math.max(
    state.recruits.nextArrivalTick,
    state.tick + Math.round(getFirmSearch(state).arrivalDays * TICKS_PER_DAY),
  )
  return { ...state, recruits: { ...state.recruits, pool, nextArrivalTick } }
}

/** Somebody who looks for a job starts to work. Whoever had one before keeps what they have learned. The caller pays. */
export function startWork(state: GameState, candidate: StaffCandidate, accountId: AccountId = FIRM_ID): GameState {
  const former = getHunters(state).find(({ member }) => member.id === candidate.id)?.member
  const member = {
    ...(former ? { ...former, accountId } : createStaffMember(candidate, accountId)),
    skillPlan: getFirstPlan(state, candidate.role),
  }
  const next = startCounting({ ...state, staff: [...state.staff, member] }, member)
  return removeHunter(removeRecruit(next, candidate.id), candidate.id)
}
