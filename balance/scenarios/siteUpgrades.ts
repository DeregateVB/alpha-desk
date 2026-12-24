import { SITE_UPGRADES } from '../../src/data/siteUpgrades'
import { getUpgradeCost } from '../../src/engine/construction'
import { getMainCompany, getSiteSlots } from '../../src/engine/factory'
import type { GameState } from '../../src/types/game'
import { factoryProfit, factoryWorth } from '../measures'
import { growFactory } from '../players'
import { createTestFactory, withoutEvents, type TestFactory } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'

/** Places that an upgrade can be good or bad for. */
const SITUATIONS: readonly { label: string; factory: TestFactory }[] = [
  { label: 'small workshop', factory: { industryId: 'car-parts', lines: 3, tierId: 'workshop', managerId: 'manager-greta', budget: 0 } },
  { label: 'large clothing plant', factory: { industryId: 'clothing', lines: 120, tierId: 'plant', managerId: 'manager-raul', budget: 0 } },
  { label: 'large food plant', factory: { industryId: 'food', lines: 120, tierId: 'plant', managerId: 'manager-raul', budget: 0 } },
  { label: 'large car plant', factory: { industryId: 'cars', lines: 14, tierId: 'plant', managerId: 'manager-raul', budget: 0 } },
  { label: 'busy hall', factory: { industryId: 'electronics', lines: 52, tierId: 'hall', managerId: 'manager-raul', budget: 0 } },
]

/** Paid like any other, with a larger loan if the cash is not enough. */
function addUpgrade(state: GameState, id: string | null): GameState {
  const main = getMainCompany(state)
  const site = main?.factory.sites[0]
  const upgrade = SITE_UPGRADES.find((entry) => entry.id === id)
  if (!main || !site || !upgrade) return state
  const upgrades = [upgrade.id]
  const lines = Math.min(site.lines, getSiteSlots(main.factory, { ...site, upgrades }))
  const factory = {
    ...main.factory,
    sites: [{ ...site, upgrades, lines }],
    loan: main.factory.loan + getUpgradeCost(state, main, site, upgrade),
  }
  return { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
}

const groups = SITUATIONS.map(({ label, factory }, i) => ({
  label,
  variants: [{ id: 'none', name: 'No upgrade' }, ...SITE_UPGRADES].map(
    ({ id, name }): Variant => ({
      id: `${i}-${id}`,
      label: `${label}: ${name}`,
      create: (seed) => addUpgrade(createTestFactory(seed, factory), id),
      player: growFactory,
      world: withoutEvents,
    }),
  ),
}))

/** Compares averages only. The table shows how close they are. */
const checks: Check[] = SITE_UPGRADES.map(({ id, name }) => (results) => {
  const worth = (variant: string) => mean(results(variant, factoryWorth.id).filter(isNumber))
  const good: string[] = []
  const bad: string[] = []
  for (const [i, { label }] of groups.entries()) {
    const list = worth(`${i}-${id}`) > worth(`${i}-none`) ? good : bad
    list.push(label)
  }
  return {
    verdict: good.length > 0 && bad.length > 0 ? 'ok' : 'problem',
    text: `${name} is worth it somewhere, but not everywhere. Yes: ${good.join(', ') || 'nowhere'}. No: ${bad.join(', ') || 'nowhere'}.`,
  }
})

export const siteUpgrades: Scenario = {
  id: 'site-upgrades',
  question: 'Is every site upgrade worth it in some factories, but not in all?',
  setup: 'One upgrade each, no events. The player keeps buying lines.',
  years: 6,
  games: 6,
  variants: groups.flatMap(({ variants }) => variants),
  measures: [factoryWorth, factoryProfit],
  checks,
}
