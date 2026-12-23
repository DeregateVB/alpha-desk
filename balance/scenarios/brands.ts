import type { Scenario, Variant } from '../types'
import { beats } from '../checks'
import { brandLevel, factoryProfit } from '../measures'
import { growFactory, spendOnName, withHabits } from '../players'
import { createTestFactory } from '../setups'

/** How much is spent on research decides how good the product is. */
const PRODUCTS = [
  { id: 'simple', label: 'simple product', research: 0 },
  { id: 'good', label: 'good product', research: 3 },
]
const EFFORTS = [0, 1, 2]

const variants: Variant[] = PRODUCTS.flatMap(({ id, label, research }) =>
  EFFORTS.map((effort) => ({
    id: `${id}-${effort}`,
    label: `A ${label}, ${effort * 100}% of the usual marketing`,
    create: (seed) =>
      createTestFactory(seed, {
        industryId: 'food',
        lines: 20,
        tierId: 'plant',
        managerId: 'manager-raul',
        budget: 0,
      }),
    player: withHabits(growFactory, spendOnName(effort, research)),
  })),
)
const find = (id: string): Variant => variants.find((variant) => variant.id === id) as Variant

export const brands: Scenario = {
  id: 'brands',
  question: 'When does marketing pay off?',
  setup: 'A food factory starts with 20 lines, grows, and never changes its marketing and research.',
  years: 10,
  games: 20,
  variants,
  measures: [factoryProfit, brandLevel],
  checks: [
    beats(find('simple-1'), find('simple-0'), factoryProfit, 0, 'A company without any marketing earns less'),
    beats(find('simple-1'), find('simple-2'), factoryProfit, 0, 'Much marketing for a simple product is wasted'),
    beats(find('good-2'), find('good-1'), factoryProfit, 0, 'Much marketing for a good product pays off'),
  ],
}
