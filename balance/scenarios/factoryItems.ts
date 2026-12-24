import { getPossibleItems } from '../../src/engine/items'
import type { Rarity } from '../../src/types/game'
import { compareInFactory } from '../factoryPerks'
import type { Scenario } from '../types'

/** An item is a small thing. More than this added to what the factory is worth makes it a must. */
const MOST: Readonly<Record<Rarity, number>> = {
  common: 0.05,
  uncommon: 0.05,
  rare: 0.08,
  epic: 0.1,
  legendary: 0.15,
  mythical: 0.2,
}

export const factoryItems: Scenario = {
  id: 'factory-items',
  question: 'Is every item of the people in a factory useful somewhere, and never a must?',
  setup: 'One item each, no events. The player keeps buying lines.',
  ...compareInFactory({
    getEntries: getPossibleItems,
    give: (person, item) => ({
      ...person,
      traits: [],
      perks: item ? [item.id] : [],
      skillPlan: [],
      // All in the drawer already, so that nobody puts on a new one during the game.
      items: getPossibleItems(person.role).map(({ id }) => id),
    }),
    isSound: ({ rarity }, gains) => Math.max(...gains) > 0 && Math.max(...gains.map(Math.abs)) <= MOST[rarity],
  }),
}
