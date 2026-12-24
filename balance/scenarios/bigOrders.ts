import { hireKeyPerson } from '../../src/engine/actions'
import type { GameState } from '../../src/types/game'
import { beats, staysWithin } from '../checks'
import { factoryProfit, factoryWorth, orderProfitShare, ordersInTime } from '../measures'
import { growFactory } from '../players'
import { createTestFactory, unwrap, withoutEvents } from '../setups'
import type { Scenario, Variant } from '../types'

const MANAGERS = [
  { id: 'weak', label: 'Weak manager', managerId: 'manager-omar' },
  { id: 'average', label: 'Average manager', managerId: 'manager-raul' },
  { id: 'best', label: 'Best manager', managerId: 'manager-viktor' },
] as const

const create = (seed: number, managerId: string): GameState =>
  unwrap(
    hireKeyPerson(
      createTestFactory(seed, { industryId: 'car-parts', lines: 30, budget: 50_000, managerId, tierId: 'plant' }),
      'floor',
      'floor-jonas',
    ),
  )

const createVariant = (id: string, label: string, managerId: string, off?: readonly string[]): Variant => ({
  id,
  label,
  create: (seed) => create(seed, managerId),
  player: growFactory,
  world: withoutEvents,
  off,
})

const groups = MANAGERS.map(({ id, label, managerId }) => ({
  label,
  full: createVariant(id, label, managerId),
  noShift: createVariant(`${id}-no-shift`, `${label}, no extra shifts`, managerId, ['task:extraShift']),
  none: createVariant(`${id}-none`, `${label}, no big orders`, managerId, ['feature:bigOrders']),
}))
const [weak, , best] = groups

export const bigOrders: Scenario = {
  id: 'big-orders',
  question: 'Do big orders and extra shifts pay off with good people, without becoming a money machine?',
  setup: 'Car parts with 30 lines, a good floor manager and a player who buys lines when they are needed. No events.',
  years: 3,
  games: 8,
  variants: groups.flatMap(({ full, noShift, none }) => [full, noShift, none]),
  measures: [orderProfitShare, ordersInTime, factoryProfit, factoryWorth],
  checks: [
    ...groups.map(({ full, label }) =>
      staysWithin(full, orderProfitShare, -0.02, 0.15, `${label}: big orders stay a small part of the profit`),
    ),
    ...(weak && best
      ? [
          beats(best.full, weak.full, orderProfitShare, 0.02, 'A better manager gets more out of them'),
          beats(best.full, best.noShift, orderProfitShare, 0, 'Extra shifts are worth their price'),
          beats(best.full, weak.full, ordersInTime, 0, 'A better manager promises what the plant can make'),
        ]
      : []),
  ],
}
