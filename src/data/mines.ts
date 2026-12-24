import type { MineType } from '../types/game'
import { DAYS_PER_YEAR } from './config'
import { earningPrice } from './money'
import { lasts } from './pace'

/**
 * Places that raw materials come from, which the player's company can open with a
 * permit. A new one needs a good that is `raw` in `GOODS`. All of them can be deleted:
 * the ones in a save go on, and permits for them are dropped.
 *
 * What it makes per year is at normal prices. `years` is how long it lasts
 * at that speed.
 */
const DRAFTS: readonly Omit<MineType, 'cost'>[] = [
  {
    id: 'farm',
    name: 'Farm',
    description: 'Small and steady. The land never runs out, but it does not leave much either.',
    goodId: 'crops',
    permitFee: 40_000,
    permitDays: lasts('short', 0.7),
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
    permitDays: lasts('short', 2),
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
    permitDays: lasts('medium', 0.35),
    revenueAnnual: 32_000_000,
    netMargin: 0.32,
    years: 10,
  },
]

/** A mine costs what it earns in about half an hour, so it is worth as much as other ways to grow. */
export const MINES: readonly MineType[] = DRAFTS.map((mine) => ({
  ...mine,
  cost: earningPrice((mine.revenueAnnual * mine.netMargin) / DAYS_PER_YEAR, 'medium', 3),
}))

export const MINES_BY_ID: ReadonlyMap<string, MineType> = new Map(
  MINES.map((mine) => [mine.id, mine]),
)
