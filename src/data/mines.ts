import type { MineType } from '../types/game'

/**
 * Places that raw materials come from, which the player's company can open with a
 * permit. A new one needs a good that is `raw` in `GOODS`. All of them can be deleted:
 * the ones in a save go on, and permits for them are dropped.
 *
 * `costs` and what it makes per year are at normal prices. `years` is how long it lasts
 * at that speed.
 */
export const MINES: readonly MineType[] = [
  {
    id: 'farm',
    name: 'Farm',
    description: 'Small and steady. The land never runs out, but it does not leave much either.',
    goodId: 'crops',
    permitFee: 40_000,
    permitDays: 40,
    cost: 7_000_000,
    revenueAnnual: 6_000_000,
    netMargin: 0.16,
    years: null,
  },
  {
    id: 'ore-mine',
    name: 'Ore mine',
    description: 'Earns well as long as there is ore. When it is empty, it is worth nothing.',
    goodId: 'ore',
    permitFee: 200_000,
    permitDays: 120,
    cost: 20_000_000,
    revenueAnnual: 12_000_000,
    netMargin: 0.26,
    years: 12,
  },
  {
    id: 'oil-field',
    name: 'Oil field',
    description: 'The largest one. How much it earns follows every move of the oil price.',
    goodId: 'oil',
    permitFee: 600_000,
    permitDays: 200,
    cost: 65_000_000,
    revenueAnnual: 32_000_000,
    netMargin: 0.32,
    years: 10,
  },
]

export const MINES_BY_ID: ReadonlyMap<string, MineType> = new Map(
  MINES.map((mine) => [mine.id, mine]),
)
