import { HIDDEN_TRAIT_MIN_DAYS, INSIGHT_FULL_DAYS } from '../data/config'
import { TRAIT_COUNT_CHANCES, TRAIT_RARITIES, TRAITS, TRAITS_BY_ID } from '../data/traits'
import type { Trait, TraitRarity } from '../types/game'
import { hashText, nextUniform } from './rng'
import { stackMults } from './stacking'

/**
 * What people are born with. The steps are kept apart so that each can change alone:
 *
 *   TRAITS            what there is, and how rare
 *   drawTraits        who gets which
 *   getPerks          what they do, through the normal pipelines (`person.ts`)
 *   getShowDay        when each one shows
 *   getKnownTraits    what the player may see
 */

export interface Born {
  id: string
  role: string
  traits?: readonly string[]
}

const RARITIES = Object.keys(TRAIT_RARITIES) as TraitRarity[]

export const getPossibleTraits = (role: string): readonly Trait[] =>
  TRAITS.filter(({ roles }) => !roles || roles.includes(role))

/** Picks one entry. The chances are compared with each other, so they need no fixed sum. */
export function pickBy<T>(roll: number, list: readonly T[], getWeight: (entry: T) => number): T | undefined {
  let rest = roll * list.reduce((sum, entry) => sum + getWeight(entry), 0)
  return list.find((entry) => (rest -= getWeight(entry)) < 0) ?? list.at(-1)
}

/** Decides what a new person is born with: first how rare, then which one. */
/** `stars` weighs the rarities that everybody talks about. At 1 the same numbers come out. */
export function drawTraits(rngState: number, role: string, stars = 1): { rngState: number; traits: string[] } {
  const roll = (): number => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const count = 1 + (pickBy(roll(), [...TRAIT_COUNT_CHANCES.keys()], (i) => TRAIT_COUNT_CHANCES[i] ?? 0) ?? 0)
  const traits: Trait[] = []
  while (traits.length < count) {
    const open = getPossibleTraits(role).filter(({ theme }) => !traits.some((t) => t.theme === theme))
    const rarities = RARITIES.filter((rarity) => open.some((trait) => trait.rarity === rarity))
    const rarity = pickBy(roll(), rarities, (id) => TRAIT_RARITIES[id].weight * (TRAIT_RARITIES[id].isNews ? stars : 1))
    const trait = pickBy(roll(), open.filter((t) => t.rarity === rarity), () => 1)
    if (!trait) break
    traits.push(trait)
  }
  return { rngState, traits: traits.map(({ id }) => id) }
}

/**
 * Days that someone must be known for until a trait shows. 0 for what they tell when they
 * apply. It follows from the person, so nothing has to be saved. What changes the wage is
 * never hidden, because the wage is not.
 */
export function getShowDay({ id }: Pick<Born, 'id'>, trait: Trait): number {
  if (trait.modifiers.salaryMult !== undefined) return 0
  const hides = nextUniform(hashText(`${id}/${trait.id}`))
  if (!trait.isSecret && hides.value >= TRAIT_RARITIES[trait.rarity].hideChance) return 0
  const share = nextUniform(hides.rngState).value
  return Math.ceil(HIDDEN_TRAIT_MIN_DAYS + (INSIGHT_FULL_DAYS - HIDDEN_TRAIT_MIN_DAYS) * share)
}

/**
 * The traits that the player may see after `days` with someone, the best first. Everything
 * outside the pipelines asks this. Without days it is what a person says about themselves,
 * and prices use only that, or they would give the rest away.
 */
export const getKnownTraits = (person: Pick<Born, 'id' | 'traits'>, days = 0): Trait[] =>
  (person.traits ?? [])
    .flatMap((id) => TRAITS_BY_ID.get(id) ?? [])
    .filter((trait) => getShowDay(person, trait) <= days)
    .sort((a, b) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity))

/** Good traits minus bad ones, to compare people. */
export const getTraitsWorth = (traits: readonly Trait[]): number =>
  traits.reduce((sum, { rarity }) => sum + TRAIT_RARITIES[rarity].worth, 0)

/** What traits do to the price of hiring someone. */
export const getTraitPriceMult = (person: Pick<Born, 'id' | 'traits'>): number =>
  stackMults(getKnownTraits(person).map(({ rarity }) => TRAIT_RARITIES[rarity].hireCostMult))

/** How much longer someone looks for a job. */
export const getTraitStayMult = (person: Pick<Born, 'id' | 'traits'>): number =>
  Math.max(1, ...getKnownTraits(person).map(({ rarity }) => TRAIT_RARITIES[rarity].stayMult))

/** The trait that makes someone worth a headline. */
export const findStarTrait = (person: Pick<Born, 'id' | 'traits'>): Trait | undefined =>
  getKnownTraits(person).find(({ rarity }) => TRAIT_RARITIES[rarity].isNews)

/**
 * What someone was born with if it is not written down: always the same for the same id.
 * So nothing has to be saved for people who wait for a job.
 */
export const getBornTraits = ({ id, role, traits }: Born): readonly string[] =>
  traits ?? drawTraits(hashText(id), role).traits

/** For saves: drops unknown traits. Someone from before traits existed gets those of their id. */
export function readTraits(raw: unknown, person: Born): readonly string[] {
  if (!Array.isArray(raw)) return getBornTraits(person)
  return [...new Set<unknown>(raw)].filter(
    (id): id is string => typeof id === 'string' && TRAITS_BY_ID.has(id),
  )
}
