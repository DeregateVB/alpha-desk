import {
  KEY_RESET_COST_YEARS,
  KEY_SKILL_GAIN_PER_LEVEL,
  KEY_XP_PER_DAY,
  MAX_SKILL,
  MAX_STAFF_LEVEL,
  SALARY_RAISE_PER_LEVEL,
} from '../data/config'
import { PERKS_BY_ID } from '../data/perks'
import type {
  FactoryManager,
  FactoryModifiers,
  FactoryState,
  KeyPerson,
  SkillBranch,
} from '../types/game'
import { followPlan, getPointsIn } from './skillTree'
import { getXpToNextLevel } from './staffMember'

/** The people who run a factory: how they learn, and what their skill trees do for it. */

/** The slot and the skill tree of the factory manager. Everyone else has the id of their job. */
export const MANAGER_SLOT = 'manager'

/** Someone who was just hired. `role` names their skill tree. */
export const createKeyPerson = (profile: FactoryManager, role: string): KeyPerson => ({
  id: profile.id,
  name: profile.name,
  skill: profile.skill,
  salaryAnnual: profile.salaryAnnual,
  role,
  level: 1,
  xp: 0,
  perks: [],
  skillPlan: [],
})

export const getKeyPeople = ({ manager, keyPeople }: FactoryState): KeyPerson[] =>
  manager ? [manager, ...Object.values(keyPeople)] : Object.values(keyPeople)

export const getKeyPersonIn = (factory: FactoryState, slot: string): KeyPerson | undefined =>
  slot === MANAGER_SLOT
    ? (factory.manager ?? undefined)
    : Object.hasOwn(factory.keyPeople, slot)
      ? factory.keyPeople[slot]
      : undefined

/** Changes whoever has a job. The same factory if nobody has it. */
export function changeKeyPerson(
  factory: FactoryState,
  slot: string,
  change: (person: KeyPerson) => KeyPerson,
): FactoryState {
  const person = getKeyPersonIn(factory, slot)
  if (!person) return factory
  return slot === MANAGER_SLOT
    ? { ...factory, manager: change(person) }
    : { ...factory, keyPeople: { ...factory.keyPeople, [slot]: change(person) } }
}

// Bonuses ---------------------------------------------------------------------

const BASE_FACTORY_MODIFIERS: Readonly<FactoryModifiers> = {
  workMult: 1,
  lineOutputMult: 1,
  lineUpkeepMult: 1,
  siteUpkeepMult: 1,
  growthMult: 1,
  wordOfMouthMult: 1,
  sideJobMult: 1,
  keySalaryMult: 1,
  workerWageMult: 1,
  hireCostMult: 1,
  trainedHiresMult: 1,
  coursePriceMult: 1,
  trainedOutputMult: 1,
  freightNeedMult: 1,
  researchPriceMult: 1,
  catchUpPriceMult: 1,
}

const KEYS = Object.keys(BASE_FACTORY_MODIFIERS) as (keyof FactoryModifiers)[]

/** Asked many times a day, and a factory is replaced when it changes, never edited. */
const known = new WeakMap<FactoryState, Readonly<FactoryModifiers>>()

/** The only place where the bonuses of a factory are combined. No factory, no bonuses. */
export function getFactoryModifiers(factory: FactoryState | undefined): Readonly<FactoryModifiers> {
  if (!factory) return BASE_FACTORY_MODIFIERS
  const before = known.get(factory)
  if (before) return before
  const result = { ...BASE_FACTORY_MODIFIERS }
  for (const { perks } of getKeyPeople(factory)) {
    for (const id of perks) {
      const modifiers = PERKS_BY_ID.get(id)?.factoryModifiers ?? {}
      for (const key of KEYS) result[key] *= modifiers[key] ?? 1
    }
  }
  known.set(factory, result)
  return result
}

/** The wage with what the person has learned, but without what others do to it. */
export const getKeySalary = ({ salaryAnnual, perks }: KeyPerson): number =>
  perks.reduce((sum, id) => sum * (PERKS_BY_ID.get(id)?.modifiers.salaryMult ?? 1), salaryAnnual)

// Learning --------------------------------------------------------------------

/** One day at work, or a share of it. A level brings skill, a point for the tree and a higher wage. */
export function learnForADay(person: KeyPerson, share = 1): KeyPerson {
  if (person.level >= MAX_STAFF_LEVEL) return followPlan(person)
  const xp = person.xp + KEY_XP_PER_DAY * share
  const needed = getXpToNextLevel(person.level)
  if (xp < needed) return followPlan({ ...person, xp })
  return followPlan({
    ...person,
    xp: xp - needed,
    level: person.level + 1,
    skill: Math.min(MAX_SKILL, person.skill + KEY_SKILL_GAIN_PER_LEVEL),
    salaryAnnual: person.salaryAnnual * (1 + SALARY_RAISE_PER_LEVEL),
  })
}

export const gainExperience = (factory: FactoryState, share = 1): FactoryState => ({
  ...factory,
  manager: factory.manager && learnForADay(factory.manager, share),
  keyPeople: Object.fromEntries(
    Object.entries(factory.keyPeople).map(([slot, person]) => [slot, learnForADay(person, share)]),
  ),
})

/** Expensive on purpose. Counts the plain wage, so that no perk makes it cheaper. */
export const getKeyResetCost = (person: KeyPerson, branch: SkillBranch): number =>
  getPointsIn(person, branch) * KEY_RESET_COST_YEARS * person.salaryAnnual
