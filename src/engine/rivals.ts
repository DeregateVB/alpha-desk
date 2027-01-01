import {
  CHIEF_CHARACTER,
  FOUNDER_LEARN_DAYS,
  FOUNDER_LIMIT,
  FOUNDER_SKILL,
  HUNTER_DAYS,
  HUNTER_LEVEL_SKILL,
  RIVAL_COUNT,
  TEAM_LOG_LENGTH,
  TICKS_PER_DAY,
} from '../data/config'
import { LAST_NAMES, RECRUIT_HIRE_COST } from '../data/recruits'
import { RIVAL_NAMES } from '../data/rivals'
import type { GameState, JobHunter, Rival, RivalEvent, RivalFirm, RivalsState, RivalTie, StaffCandidate, StaffMember } from '../types/game'
import { createName } from './bosses'
import type { Leanings } from './decision'
import { createRivalFirm } from './rivalFirm'
import { createRolls, hashText } from './rng'
import { isFeatureOn } from './switches'
import { getBestSkill } from './teams'
import { getAccountWorth } from './worth'

/**
 * Facts about rival firms, and about people between two jobs. A rival has a founder who decides
 * alone (`rivalStage.ts`), and whose people work with the same code as those of the player
 * (`rivalFirm.ts`).
 */

// Firms ---------------------------------------------------------------------------------

/** Its name, its founder and its luck follow from the seed of the game and its number. */
export function createRival(seed: number, id: number, tick: number): Rival {
  const roll = createRolls(`rival-${seed}-${id}`)
  const founderName = createName(`founder-${id}`, seed)
  const lastName = founderName.split(' ').at(-1) ?? LAST_NAMES[0] ?? ''
  const pattern = RIVAL_NAMES[Math.floor(roll() * RIVAL_NAMES.length)] ?? '{}'
  const name = pattern.replace('{}', lastName)
  const firm = createRivalFirm(hashText(`rival-luck-${seed}-${id}`))
  return {
    id,
    name,
    founderName,
    openedTick: tick,
    nextTick: tick,
    firm,
    best: firm.accounts.firm.cash,
    paidToFounder: 0,
    ties: {},
    asked: {},
    starIds: [],
    history: [],
    log: [{ tick, kind: 'opened', name: founderName }],
  }
}

/** The first ones open together with the firm of the player. */
export const createRivals = (seed: number, tick: number): RivalsState => ({
  rngState: hashText(`rivals-${seed}`),
  nextId: RIVAL_COUNT + 1,
  list: Array.from({ length: RIVAL_COUNT }, (_, i) => createRival(seed, i + 1, tick)),
  nextOpeningTick: 0,
  hunters: [],
})

export const getRivalWorth = (state: GameState, { accounts }: Pick<RivalFirm, 'accounts'>): number =>
  // Rivals own no parts of companies without a stock, and no calls and puts.
  getAccountWorth({ ...state, stakes: [], options: null, deliveries: null }, accounts.firm)

export const findRivalOf = ({ rivals }: Pick<GameState, 'rivals'>, staffId: string): { rival: Rival; member: StaffMember } | null => {
  for (const rival of rivals.list) {
    const member = rival.firm.staff.find(({ id }) => id === staffId)
    if (member) return { rival, member }
  }
  return null
}

export const changeRival = (state: GameState, id: number, change: (rival: Rival) => Rival): GameState => ({
  ...state,
  rivals: { ...state.rivals, list: state.rivals.list.map((rival) => (rival.id === id ? change(rival) : rival)) },
})

/** Writes something into the story of a rival. */
export const addToStory = (rival: Rival, tick: number, event: Omit<RivalEvent, 'tick'>): Rival => ({
  ...rival,
  log: [{ tick, ...event }, ...rival.log].slice(0, TEAM_LOG_LENGTH),
})

// Founders ------------------------------------------------------------------------------

const getKey = (seed: number, { id }: Pick<Rival, 'id'>) => `founder-${seed}-${id}`

/** What a founder was born with. It never changes. */
export function getFounderCharacter({ seed }: Pick<GameState, 'seed'>, rival: Pick<Rival, 'id'>): Leanings {
  const roll = createRolls(`character-${getKey(seed, rival)}`)
  const draw = () => CHIEF_CHARACTER * (2 * roll() - 1)
  return { bold: draw(), loyal: draw(), young: draw(), generous: draw() }
}

/** How well a founder judges people and purchases. They learn it on the job, more and more slowly. */
export function getFounderSkill({ seed, tick }: Pick<GameState, 'seed' | 'tick'>, rival: Pick<Rival, 'id' | 'openedTick'>): number {
  const roll = createRolls(`skill-${getKey(seed, rival)}`)
  const between = ({ min, max }: { min: number; max: number }) => min + (max - min) * roll()
  const start = between(FOUNDER_SKILL)
  const days = Math.max(0, tick - rival.openedTick) / TICKS_PER_DAY
  return start + (between(FOUNDER_LIMIT) - start) * (1 - Math.exp(-days / FOUNDER_LEARN_DAYS))
}

// People between two jobs ---------------------------------------------------------------

/** What somebody costs who has worked before. The same price as for a recruit, and experience counts. */
export function getHunterPrice(member: StaffMember): number {
  const points = getBestSkill(member) + (member.level - 1) * HUNTER_LEVEL_SKILL
  const { base, perSkill, exponent } = RECRUIT_HIRE_COST
  return Math.round((base + perSkill * (points / 50) ** exponent) / 50) * 50
}

/** Leaves behind whatever belongs to the old office. */
const pack = ({ study: _study, support: _support, room: _room, onBreak: _onBreak, ...member }: StaffMember): StaffMember => ({ ...member, studentId: null })

/** Somebody looks for a new job from now on. */
export function addHunter(state: GameState, member: StaffMember, tie?: RivalTie, hireCost = getHunterPrice(member)): GameState {
  if (!isFeatureOn('rivals')) return state
  const hunter: JobHunter = { member: pack(member), hireCost, ...(tie && { tie }), untilTick: state.tick + HUNTER_DAYS * TICKS_PER_DAY }
  return { ...state, rivals: { ...state.rivals, hunters: [...removeFrom(state.rivals.hunters, member.id), hunter] } }
}

const removeFrom = (hunters: readonly JobHunter[], id: string): JobHunter[] => hunters.filter(({ member }) => member.id !== id)

export const removeHunter = (state: GameState, id: string): GameState =>
  state.rivals.hunters.some(({ member }) => member.id === id)
    ? { ...state, rivals: { ...state.rivals, hunters: removeFrom(state.rivals.hunters, id) } }
    : state

/** People with a past whom the player could hire. Whoever never got a job here has given up on it. */
export const getHunters = ({ rivals }: Pick<GameState, 'rivals'>): JobHunter[] =>
  isFeatureOn('rivals') ? rivals.hunters.filter(({ tie }) => tie !== 'turnedDown') : []

export const getHunterAsCandidate = ({ member, hireCost }: JobHunter): StaffCandidate => ({
  id: member.id,
  name: member.name,
  role: member.role,
  archetypeId: member.archetypeId,
  skills: member.skills,
  hireCost,
  salaryPerMinute: member.salaryPerMinute,
  potential: member.potential ?? undefined,
  traits: member.traits,
})
