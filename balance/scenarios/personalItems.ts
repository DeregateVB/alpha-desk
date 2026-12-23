import { getPossibleItems } from '../../src/engine/items'
import { beats } from '../checks'
import { returnPerYear, worstFall } from '../measures'
import { createGame, createTestPerson, withStaff } from '../setups'
import type { Scenario, Variant } from '../types'

const NOTHING = { id: 'none', name: 'Nothing', perks: [] as string[] }
const ITEMS = getPossibleItems('trader')
const CHOICES = [NOTHING, ...ITEMS.map(({ id, name }) => ({ id, name, perks: [id] }))]
/** An item is a small thing. More than this per year would make it a must. */
const MOST_PER_YEAR = 0.05

/** A real wage and the usual level of experience, so that every downside counts. */
const variants = CHOICES.map(({ id, name, perks }): Variant => ({
  id,
  label: name,
  create: (seed) =>
    withStaff(createGame(seed, 100_000), {
      ...createTestPerson('trader', 45),
      level: 5,
      salaryPerMinute: 150,
      perks,
      // All in the drawer already, so that nobody puts on a new one during the game.
      items: ITEMS.map((item) => item.id),
    }),
}))
const [none, ...withItem] = variants

export const personalItems: Scenario = {
  id: 'personal-items',
  question: 'Is every personal item of a trader a small thing, and never a must?',
  setup: 'One skilled trader with $100,000 and a wage, with one item each.',
  years: 3,
  games: 60,
  variants,
  measures: [returnPerYear, worstFall],
  checks: none
    ? withItem.flatMap((variant) => [
        beats(variant, none, returnPerYear, -MOST_PER_YEAR, `${variant.label} does not ruin a trader`),
        beats(none, variant, returnPerYear, -MOST_PER_YEAR, `${variant.label} is no must`),
      ])
    : [],
}
