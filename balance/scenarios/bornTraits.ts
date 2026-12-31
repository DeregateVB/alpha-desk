import { getPossibleTraits } from '../../src/engine/traits'
import type { TraitRarity } from '../../src/types/game'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Check, Scenario, Variant } from '../types'

/** What one trait may change per year, compared with the same person without it. */
const RANGE: Readonly<Record<TraitRarity, { min: number; max: number }>> = {
  flaw: { min: -0.08, max: 0.02 },
  common: { min: -0.03, max: 0.05 },
  uncommon: { min: -0.03, max: 0.06 },
  rare: { min: -0.03, max: 0.08 },
  epic: { min: -0.02, max: 0.12 },
  legendary: { min: 0, max: 0.15 },
  mythical: { min: 0, max: 0.2 },
}

const createVariant = (id: string, label: string, traits: string[]): Variant => ({
  id,
  label,
  create: (seed) =>
    withStaff(createGame(seed, 100_000), {
      ...createTestPerson('trader', 45),
      level: 5,
      salaryPerMinute: 150,
      traits,
    }),
})

const none = createVariant('none', 'Nothing special', [])
const traits = getPossibleTraits('trader').map((trait) => ({
  trait,
  variant: createVariant(trait.id, trait.name, [trait.id]),
}))

export const bornTraits: Scenario = {
  id: 'born-traits',
  question: 'Does a trait that a trader is born with matter, without deciding everything?',
  setup: 'One skilled trader with $100,000 and a wage, on the whole portfolio, with one trait each.',
  years: 3,
  games: 30,
  variants: [none, ...traits.map(({ variant }) => variant)],
  measures: [returnPerYear, worstFall],
  checks: traits.flatMap(({ trait, variant }): Check[] => {
    const { min, max } = RANGE[trait.rarity]
    return [
      beats(variant, none, returnPerYear, min, `${trait.name} (${trait.rarity}) is not too bad`),
      beats(none, variant, returnPerYear, -max, `${trait.name} (${trait.rarity}) is not too good`),
    ]
  }),
}
