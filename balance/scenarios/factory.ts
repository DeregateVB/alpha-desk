import { INDUSTRIES } from '../../src/data/industries'
import { MANAGER_CANDIDATES } from '../../src/data/managers'
import { foundCompany, hireManager } from '../../src/engine/actions'
import { createInitialState } from '../../src/engine/state'
import { staysWithin } from '../checks'
import { factoryCash, factoryLines, factoryProfit, yearsToListing } from '../measures'
import { fillKeyPosts, growFactory, hireFactoryManager, planKeyTrees, withHabits } from '../players'
import { unwrap } from '../setups'
import type { Player, Scenario, Variant } from '../types'

const createVariant = (id: string, label: string, industryId: string, player: Player): Variant => ({
  id,
  label,
  create: (seed) => unwrap(foundCompany(createInitialState(seed), industryId, label)),
  player,
})

const byIndustry = INDUSTRIES.map(({ id, name }) =>
  createVariant(id, name, id, withHabits(growFactory, hireFactoryManager(0.03), fillKeyPosts(0.006), planKeyTrees)),
)

/** The same small company with the most expensive manager from the first day. */
const best = MANAGER_CANDIDATES.at(-1)
const tooGood = createVariant('too-good', `Food, always ${best?.name}`, 'food', (state) => {
  const hired = best && hireManager(state, best.id)
  return growFactory(hired?.ok ? hired.state : state)
})

export const factory: Scenario = {
  id: 'factory',
  question: 'Can every industry be built up from its founding loan?',
  setup:
    'A new company that buys lines while there are customers, and hires better managers as it grows.',
  years: 6,
  games: 8,
  variants: [...byIndustry, tooGood],
  measures: [factoryProfit, factoryCash, factoryLines, yearsToListing],
  checks: [
    ...byIndustry.map((variant) =>
      staysWithin(variant, factoryProfit, 0, Infinity, `${variant.label} earns a profit`),
    ),
    staysWithin(tooGood, factoryProfit, -Infinity, 0, 'A top manager is too expensive for a small factory'),
  ],
}
