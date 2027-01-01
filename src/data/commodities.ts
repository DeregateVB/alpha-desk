import type { GoodId } from '../types/game'
import { lasts } from './pace'

/**
 * The raw materials that can be traded on the side. Each one is a good of `goods.ts`, so what it costs
 * reaches every company that needs it. Append to add one: its fund, news and screens follow from this list.
 */
export interface CommodityShockDefinition {
  title: string
  push: number
}

export interface CommodityDefinition {
  goodId: GoodId
  name: string
  fundId: string
  ticker: string
  /** The industry whose fund and people follow it. */
  sector: string
  /** Log push on the price in each mood of the market. Weighted by how long the moods last, they cancel out. */
  regimePush: Readonly<Record<string, number>>
  /** Log push while money is dear. Cheap money pushes the other way. */
  creditPush: number
  shocks: readonly CommodityShockDefinition[]
}

export const COMMODITIES: readonly CommodityDefinition[] = [
  {
    goodId: 'oil',
    name: 'Oil and gas',
    fundId: 'fund-oil',
    ticker: 'ADOIL',
    sector: 'Energy',
    regimePush: { expansion: 0.06, downturn: -0.12 },
    creditPush: -0.04,
    shocks: [
      { title: 'A pipeline is closed', push: 0.25 },
      { title: 'Trouble in an oil region', push: 0.35 },
      { title: 'A large new field starts to pump', push: -0.2 },
      { title: 'Producers pump more to win customers', push: -0.25 },
    ],
  },
  {
    goodId: 'ore',
    name: 'Industrial metals',
    fundId: 'fund-metals',
    ticker: 'ADMET',
    sector: 'Materials',
    regimePush: { expansion: 0.05, downturn: -0.1 },
    creditPush: -0.05,
    shocks: [
      { title: 'A strike stops large mines', push: 0.25 },
      { title: 'A building boom eats up metal', push: 0.2 },
      { title: 'New mines open', push: -0.18 },
      { title: 'Builders put projects on hold', push: -0.2 },
    ],
  },
  {
    goodId: 'crops',
    name: 'Farm goods',
    fundId: 'fund-crops',
    ticker: 'ADAGR',
    sector: 'Staples',
    regimePush: { expansion: 0.02, downturn: -0.04 },
    creditPush: -0.01,
    shocks: [
      { title: 'A drought hits farm regions', push: 0.3 },
      { title: 'Floods ruin a harvest', push: 0.22 },
      { title: 'A record harvest', push: -0.22 },
    ],
  },
]

export const COMMODITY_BY_GOOD: ReadonlyMap<GoodId, CommodityDefinition> = new Map(COMMODITIES.map((c) => [c.goodId, c]))

/** The most that mood, credit and shocks push a price together, so that no spike stalls a small factory. */
export const MOST_COMMODITY_PUSH = 0.4
/** A factory is warned once a raw material changes its costs by this much. */
export const INPUT_WARNING_FROM = 0.02

/** Market days between two shocks on average, for each commodity. */
export const SHOCK_EVERY_DAYS = lasts('long', 0.5)
/** Market days that a shock lasts, from and to. */
export const SHOCK_DAYS = { from: lasts('medium', 0.5), to: lasts('medium', 2) }
/** How much of the forecast of a price a trader can make use of. Below 1, or the swing back would be free money. */
export const COMMODITY_EDGE = 0.5
/** How hard dear oil weighs on the mood of other stocks, as yearly log drift per unit of price above usual, and its limit. */
export const OIL_MOOD = 0.08
export const MOST_OIL_MOOD = 0.04
/** A price this far off usual is worth a note. */
export const COMMODITY_NOTE_FROM = 0.08
