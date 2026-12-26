import {
  APPLICANTS_PER_GRADE,
  APPLICANT_LIMIT_SPREAD,
  APPLICANT_PRICE_PER_SKILL,
  APPLICANT_SKILL_SPREAD,
  DECENT_LIMIT,
  FIRST_PEOPLE_LIMIT,
  LEAST_GROWTH,
  MAX_SKILL,
  MIN_SKILL,
} from '../data/config'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import { STAFF_CANDIDATES } from '../data/staff'
import { FIRST_CHOICES_PER_TYPE, INTERN_STORIES, INTERNS } from '../data/traders'
import type { GameState, StaffCandidate, StaffSkill, StaffSkills } from '../types/game'
import { createRolls, hashText } from './rng'
import { drawTraits, getTraitPriceMult } from './traits'

/**
 * The people who look for a job in the office from the first day on and wait forever. The data
 * only has models: what someone of this kind can do and costs. Who comes follows from the seed
 * of the game, so every game has others and nothing about them is saved. Recruits, who come and
 * go, are in `recruits.ts`.
 */

/** Between the id of a model and the number of a person. */
const NUMBER_SIGN = '~'

export const getModelId = (id: string): string => id.split(NUMBER_SIGN)[0] ?? id

const roundTo = (value: number, step: number): number => Math.round(value / step) * step

/** Someone like this model. The last two say how far they can grow at the very least and at the very most. */
function createApplicant(model: StaffCandidate, seed: number, number: number, leastLimit = 0, mostLimit = MAX_SKILL): StaffCandidate {
  const id = `${model.id}${NUMBER_SIGN}${seed.toString(36)}-${number}`
  const roll = createRolls(id)
  const pick = (names: readonly string[]) => names[Math.floor(roll() * names.length)] ?? ''
  const vary = (spread: number) => spread * (2 * roll() - 1)

  const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`
  const skills: StaffSkills = {}
  const changes: number[] = []
  for (const [skill, usual] of Object.entries(model.skills) as [StaffSkill, number][]) {
    const value = Math.min(MAX_SKILL, Math.max(MIN_SKILL, Math.round(usual + vary(APPLICANT_SKILL_SPREAD))))
    skills[skill] = value
    changes.push(value - usual)
  }
  const better = changes.reduce((sum, change) => sum + change, 0) / Math.max(1, changes.length)
  // Like for recruits, the price follows from what everyone can see, never from how far they can grow.
  const worth = 1 + APPLICANT_PRICE_PER_SKILL * better
  const { traits } = drawTraits(hashText(`traits-${id}`), model.role)
  const price = model.hireCost * worth * getTraitPriceMult({ id, traits })
  const limit = (model.potential?.limit ?? MAX_SKILL) + vary(APPLICANT_LIMIT_SPREAD)
  const least = Math.max(leastLimit, Math.max(...Object.values(skills)) + LEAST_GROWTH)
  return {
    ...model,
    id,
    name,
    skills,
    hireCost: roundTo(price, 50),
    salaryPerMinute: Math.max(1, Math.round(model.salaryPerMinute * worth)),
    potential: { limit: Math.round(Math.min(mostLimit, Math.max(least, limit))), guessAt: roll() },
    traits,
  }
}

/** Who of the interns asks for the first job in this game: a few of each type. The others look for a job like anybody else. */
function pickFirstChoices(seed: number): readonly StaffCandidate[] {
  const getTurn = ({ id }: StaffCandidate) => hashText(`first-${id}-${seed}`)
  return INTERNS.filter((intern) => {
    const before = INTERNS.filter(({ archetypeId }) => archetypeId === intern.archetypeId).filter((other) => getTurn(other) < getTurn(intern))
    return before.length < FIRST_CHOICES_PER_TYPE
  })
}

function createApplicants(seed: number): readonly StaffCandidate[] {
  const firstChoices = pickFirstChoices(seed)
  // One of them can always get further than most, but none of them to the top. The game does not say who.
  const decent = firstChoices[hashText(`decent-${seed}`) % firstChoices.length]
  return STAFF_CANDIDATES.flatMap((model) =>
    Array.from({ length: APPLICANTS_PER_GRADE }, (_, i) =>
      createApplicant(
        model,
        seed,
        i + 1,
        i === 0 && model.id === decent?.id ? DECENT_LIMIT : 0,
        INTERNS.includes(model) ? FIRST_PEOPLE_LIMIT : MAX_SKILL,
      ),
    ),
  )
}

/** They never change during a game, and are asked for all the time. */
let last: { seed: number; people: readonly StaffCandidate[] } | null = null

/** Everyone who looks for a job from the start, also those who work for the player by now. */
export function getApplicants({ seed }: Pick<GameState, 'seed'>): readonly StaffCandidate[] {
  if (last?.seed !== seed) last = { seed, people: createApplicants(seed) }
  return last.people
}

/** Who offers to be the first person of a new firm. */
export const getInterns = (state: Pick<GameState, 'seed'>): StaffCandidate[] => {
  const models = new Set(pickFirstChoices(state.seed).map(({ id }) => id))
  return getApplicants(state).filter(({ id }) => models.has(getModelId(id)))
}

/** What an intern tells about themselves. Only for the first day, so it is no part of the person. */
export function getStory({ id }: Pick<StaffCandidate, 'id'>): string {
  const stories = INTERN_STORIES[getModelId(id)] ?? []
  return stories[hashText(`story-${id}`) % Math.max(1, stories.length)] ?? ''
}
