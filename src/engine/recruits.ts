import { MAX_SKILL, TICKS_PER_DAY } from '../data/config'
import {
  FIRST_NAMES,
  LAST_NAMES,
  RECRUIT_ARRIVAL_DAYS,
  RECRUIT_GROWTH,
  RECRUIT_GROWTH_RARITY,
  RECRUIT_HIRE_COST,
  RECRUIT_OTHER_SKILL,
  RECRUIT_POOL_SIZE,
  RECRUIT_PRIMARY_SKILL,
  RECRUIT_SALARY,
  RECRUIT_STAY_DAYS,
} from '../data/recruits'
import { ROLES } from '../data/roles'
import { ARCHETYPES_BY_ID, STAFF_CANDIDATES } from '../data/staff'
import type { GameState, Recruit, RecruitsState, StaffCandidate, StaffSkills } from '../types/game'
import { record } from './journal'
import { nextUniform } from './rng'
import { isFeatureOn, isOn } from './switches'
import { drawTraits, findStarTrait, getTraitPriceMult, getTraitStayMult } from './traits'

/**
 * Who can be hired: the people in the registry, and recruits who come and go.
 * Everything about a recruit is decided when they arrive. The recruits have their
 * own random numbers, so they never change what happens on the market.
 */

const ARCHETYPES = [...ARCHETYPES_BY_ID.values()].filter(({ isFirstJob }) => !isFirstJob)

/** Decides everything about one new person, the hidden parts included. */
function createRecruit(rngState: number, number: number, tick: number) {
  const roll = (): number => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const between = ({ min, max }: { min: number; max: number }, share = roll()) =>
    Math.round(min + (max - min) * share)
  const pick = <T>(list: readonly T[]): T => list[Math.floor(roll() * list.length)] as T

  const archetype = pick(ARCHETYPES)
  const primary = between(RECRUIT_PRIMARY_SKILL)
  const skills: StaffSkills = {}
  for (const skill of ROLES[archetype.role].skills) {
    // Nobody is better at a side skill than at their own job.
    skills[skill] =
      skill === archetype.primarySkill ? primary : Math.min(primary, between(RECRUIT_OTHER_SKILL))
  }
  const priceAt = ({ base, perSkill, exponent }: typeof RECRUIT_HIRE_COST | typeof RECRUIT_SALARY) =>
    base + perSkill * (primary / 50) ** exponent

  const born = drawTraits(rngState, archetype.role)
  rngState = born.rngState

  const id = `recruit-${number}`
  const person: StaffCandidate = {
    id,
    role: archetype.role,
    archetypeId: archetype.id,
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    skills,
    hireCost: Math.round((priceAt(RECRUIT_HIRE_COST) * getTraitPriceMult({ id, traits: born.traits })) / 50) * 50,
    salaryPerMinute: Math.round(priceAt(RECRUIT_SALARY)),
    potential: {
      limit: Math.min(MAX_SKILL, primary + between(RECRUIT_GROWTH, roll() ** RECRUIT_GROWTH_RARITY)),
      guessAt: roll(),
    },
    traits: born.traits,
  }
  const stayDays = Math.round(between(RECRUIT_STAY_DAYS) * getTraitStayMult(person))
  const recruit: Recruit = { person, leavesTick: tick + stayDays * TICKS_PER_DAY }
  return { rngState, recruit }
}

function addRecruit(recruits: RecruitsState, tick: number): RecruitsState {
  const { rngState, recruit } = createRecruit(recruits.rngState, recruits.nextNumber, tick)
  return {
    rngState,
    nextNumber: recruits.nextNumber + 1,
    nextArrivalTick: tick + RECRUIT_ARRIVAL_DAYS * TICKS_PER_DAY,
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

/** Once per market day: people who found another job leave, and new ones arrive. */
export function updateRecruits(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  let { recruits } = state
  const pool = recruits.pool.filter(({ leavesTick }) => leavesTick > state.tick)
  if (pool.length < recruits.pool.length) recruits = { ...recruits, pool }
  if (pool.length < RECRUIT_POOL_SIZE && state.tick >= recruits.nextArrivalTick) {
    recruits = addRecruit(recruits, state.tick)
    const person = recruits.pool.at(-1)?.person
    const star = person && findStarTrait(person)
    if (star) {
      const label = `${person.name} is looking for a job: ${star.name}`
      return record({ ...state, recruits }, { kind: 'starRecruit', subjectId: person.id, label })
    }
  }
  return recruits === state.recruits ? state : { ...state, recruits }
}

export interface JobSeeker {
  person: StaffCandidate
  /** Null for people who wait forever. */
  leavesTick: number | null
}

/** Everyone who can be hired now. The only list the actions and the UI read. */
export function getJobSeekers(state: GameState): JobSeeker[] {
  const hired = new Set(state.staff.map(({ id }) => id))
  return [
    ...STAFF_CANDIDATES.map((person) => ({ person, leavesTick: null })),
    ...(isFeatureOn('recruits') ? state.recruits.pool : []),
  ].filter(({ person }) => !hired.has(person.id) && isOn('role', person.role))
}

/** Takes someone who was hired out of the pool. Their place is filled later. */
export function removeRecruit(state: GameState, id: string): GameState {
  const pool = state.recruits.pool.filter(({ person }) => person.id !== id)
  if (pool.length === state.recruits.pool.length) return state
  const nextArrivalTick = Math.max(
    state.recruits.nextArrivalTick,
    state.tick + RECRUIT_ARRIVAL_DAYS * TICKS_PER_DAY,
  )
  return { ...state, recruits: { ...state.recruits, pool, nextArrivalTick } }
}
