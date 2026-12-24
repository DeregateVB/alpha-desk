import {
  INSIGHT_FULL_DAYS,
  TALENT_CROWD,
  TALENT_PICKS,
  TALENT_ROOM,
  TALENT_SKILL_MEAN,
  TALENT_SKILL_SPREAD,
  TALENT_WAGE,
  TICKS_PER_DAY,
} from '../data/config'
import { KEY_GRADES, KEY_POSTS } from '../data/keyPeople'
import { MANAGER_GRADES } from '../data/managers'
import { FIRST_NAMES, LAST_NAMES } from '../data/recruits'
import { TALENT_CHANCE } from '../data/skillCurves'
import { TRAIT_RARITIES, TRAITS_BY_ID } from '../data/traits'
import type { FactoryManager, FactoryState, GameModifiers, GameState, Talent, TalentsState } from '../types/game'
import { decide, readCurve, type Option } from './decision'
import { getMainCompany } from './factory'
import { record } from './journal'
import { getKeyPeople, getKeyPotential, MANAGER_SLOT } from './keyPeople'
import { forkRng, nextGaussian, nextUniform } from './rng'
import { canDo } from './staffTasks'
import { onlyOn } from './switches'
import { getBornTraits } from './traits'
import { countWorkers } from './workforce'

/**
 * Talents: ordinary workers who turn out to be made for a job in the team. Only a training
 * officer who gives courses can find one. They ask for less than others with their skill,
 * and hold nothing back, because everyone has seen them at work.
 *
 * Whoever waits here is a candidate like any other (`candidates.ts`), so hiring, learning
 * and letting go need no code of their own.
 */

export const createTalents = (): TalentsState => ({ rngState: null, people: [] })

const getJobs = () => [
  { slot: MANAGER_SLOT, name: 'plant manager' },
  ...onlyOn('job', KEY_POSTS).map(({ id, name }) => ({ slot: id, name: name.toLowerCase() })),
]

/** What people with this skill usually ask for in a job. */
function getUsualWage(slot: string, skill: number): number {
  const models = slot === MANAGER_SLOT ? MANAGER_GRADES : (KEY_GRADES[slot] ?? [])
  return readCurve(models.map((model): [number, number] => [model.skill, model.salaryAnnual]), skill)
}

/** Someone who learned here, and asks for less than others with their skill. */
export const createTalent = (person: Omit<Talent, 'salaryAnnual' | 'traits'>): Talent => ({
  ...person,
  potential: getKeyPotential(person),
  salaryAnnual: Math.round((getUsualWage(person.slot, person.skill) * TALENT_WAGE) / 1_000) * 1_000,
})

/** Those who wait for a job, the newest first. */
export function getTalents(factory: FactoryState, slot: string): Talent[] {
  const employed = new Set(getKeyPeople(factory).map(({ id }) => id))
  return factory.talents.people.filter((talent) => talent.slot === slot && !employed.has(talent.id))
}

/** How good someone looks to an officer who knows them: their skill, and what they were born with. */
const TRAIT_VALUE = 10
const getPromise = ({ id, skill }: FactoryManager, slot: string): number =>
  getBornTraits({ id, role: slot }).reduce((sum, trait) => {
    const known = TRAITS_BY_ID.get(trait)
    return sum + (known ? TRAIT_RARITIES[known.rarity].worth * TRAIT_VALUE : 0)
  }, skill)

/** Chance per market day. It takes courses, and many people to find someone special among. */
export function getTalentChance(state: GameState): number {
  const main = getMainCompany(state)
  const officer = main && Object.values(main.factory.keyPeople).find((person) => canDo(person, 'findTalent'))
  if (!main || !officer || !((main.company.departments.training?.budgetAnnual ?? 0) > 0)) return 0
  const count = main.company.workers ? countWorkers(main.company.workers) : 0
  return readCurve(TALENT_CHANCE, officer.skill) * (count / (count + TALENT_CROWD))
}

/** Once per market day the training officer may notice someone in a course. */
export function findTalents(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const chance = getTalentChance(state)
  const main = getMainCompany(state)
  if (!main || chance === 0) return state
  const { company, factory } = main
  const officer = Object.values(factory.keyPeople).find((person) => canDo(person, 'findTalent'))
  if (!officer) return state
  // Its own luck, so that talents never change the market.
  let rngState = factory.talents.rngState ?? forkRng((state.rngState ^ state.tick) >>> 0).own
  const save = (people: Talent[]): GameState => ({
    ...state,
    companies: {
      ...state.companies,
      [main.id]: { ...company, factory: { ...factory, talents: { rngState, people } } },
    },
  })
  const roll = () => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  if (roll() >= chance) return save(factory.talents.people)

  const jobs = getJobs()
  const job = jobs[Math.floor(roll() * jobs.length)]
  if (!job) return save(factory.talents.people)
  // Some people stand out in a course. A good officer sees who of them is the best.
  const options = Array.from({ length: TALENT_PICKS }, (_, index): Option<Talent> => {
    const luck = nextGaussian(rngState)
    rngState = luck.rngState
    const skill = Math.round(Math.min(TALENT_SKILL_MEAN * 2, Math.max(1, TALENT_SKILL_MEAN + TALENT_SKILL_SPREAD * luck.value)))
    const first = FIRST_NAMES[Math.floor(roll() * FIRST_NAMES.length)]
    const last = LAST_NAMES[Math.floor(roll() * LAST_NAMES.length)]
    const talent = createTalent({
      id: `talent-${state.tick}-${index}`,
      name: `${first} ${last}`,
      skill,
      slot: job.slot,
      foundBy: officer.name,
    })
    return { choice: talent, value: getPromise(talent, job.slot), scale: TALENT_SKILL_MEAN }
  })
  const { picked, rngState: after } = decide(rngState, options, officer.skill)
  rngState = after
  if (!picked) return save(factory.talents.people)
  const talent = picked.choice
  // With no place left, whoever waited longest goes back to their old work.
  const waiting = [talent, ...jobs.flatMap(({ slot }) => getTalents(factory, slot))]
  const kept = new Set(waiting.sort((a, b) => getFoundTick(b) - getFoundTick(a)).slice(0, TALENT_ROOM))
  const found = save([talent, ...factory.talents.people].filter((person) => kept.has(person)))
  const known = {
    ...found,
    insight: { ...found.insight, days: { ...found.insight.days, [talent.id]: INSIGHT_FULL_DAYS } },
  }
  const label = `${officer.name} found a talent among your workers: ${talent.name}, ${job.name}`
  return record(known, { kind: 'talentFound', subjectId: talent.id, label })
}

const getFoundTick = ({ id }: Talent): number => Number(id.split('-')[1]) || 0
