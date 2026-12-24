import { getPossibleTraits } from '../../src/engine/traits'
import { compareInFactory } from '../factoryPerks'
import type { Scenario } from '../types'

/** No single person may lift what a whole factory is worth by more than this. */
const MOST = 0.3

export const factoryTraits: Scenario = {
  id: 'factory-traits',
  question: 'Does what people in a factory are born with help, without making anyone a must?',
  setup: 'One trait each, no events. The player keeps buying lines.',
  ...compareInFactory({
    // Only traits that hardly another job has, those that nobody talks about, and blessings.
    getEntries: (slot) => getPossibleTraits(slot).filter(({ rarity, roles, isSecret }) => isSecret || rarity === 'mythical' || (roles && roles.length <= 2)),
    give: (person, trait) => ({ ...person, traits: trait ? [trait.id] : [] }),
    isSound: ({ rarity }, gains) => {
      const best = Math.max(...gains)
      return rarity === 'flaw' ? best <= 0.01 : best > 0 && best <= MOST
    },
  }),
}
