import {
  AGILE_BELOW,
  BRAND_DELIVERY,
  BRAND_GAIN,
  BRAND_LOSS,
  BRAND_MARKETING,
  BRAND_QUALITY,
  BRAND_QUALITY_LIMIT,
  BRAND_TRUST,
  DAYS_PER_YEAR,
  MARKETING_EFFORTS,
  MARKETING_PLAN_DAYS,
  MARKETING_TRUTH,
  OUTSIDE_RIVALS,
  TICKS_PER_DAY,
  USUAL_BRAND,
} from '../data/config'
import type { CompanyState, GameModifiers, GameState, GoodId, GoodsState } from '../types/game'
import { BRAND_KINDS, getBrand, getBrandKind, getUsualMarketing, limitLevel } from './brand'
import { getCompanyEffects } from './companyEffects'
import { decide, type Option } from './decision'
import { getMainGood } from './goods'
import { getControl } from './ownership'
import { getAppeal, getUsualLevel } from './quality'
import { forkRng } from './rng'

/** What makes a brand or a reputation rise and fall, day by day. */

// Where it comes from ---------------------------------------------------------------------

type BrandSource = (company: CompanyState, goods: GoodsState) => number

/** From -1, far worse than what is usual, to 1, far better. */
const getQualityLead = ({ lines }: CompanyState, goods: GoodsState): number => {
  const lead = lines.reduce(
    (sum, { goodId, share, quality }) =>
      sum + share * (getAppeal(quality) - getAppeal(getUsualLevel(goods, goodId))),
    0,
  )
  return Math.max(-1, Math.min(1, (BRAND_QUALITY * lead) / BRAND_QUALITY_LIMIT))
}

/** Points for an effort. Advertising works best for something that is worth it. */
function getMarketingPoints(company: CompanyState, goods: GoodsState, effort: number): number {
  if (!BRAND_KINDS[getBrandKind(company)].marketing) return 0
  const points = BRAND_MARKETING * (Math.sqrt(effort) - 1)
  if (points <= 0) return points
  return points * Math.max(0, 1 + MARKETING_TRUTH * getQualityLead(company, goods))
}

/**
 * Points above or below the usual level that a company deserves. To let something
 * else count, such as prices or a sponsor, add an entry. The UI shows each on its own.
 */
export const BRAND_SOURCES = {
  quality: {
    label: 'Quality of the products',
    read: (company, goods) => BRAND_QUALITY_LIMIT * getQualityLead(company, goods),
  },
  marketing: {
    label: 'Marketing',
    read: (company, goods) => getMarketingPoints(company, goods, getBrand(company).effort),
  },
  delivery: {
    label: 'Orders not filled',
    // Without workers or a factory a company always keeps up.
    read: (company) =>
      company.workers || company.factory
        ? -BRAND_DELIVERY * (1 - getCompanyEffects(company).capacity)
        : 0,
  },
  trust: { label: 'Lost trust', read: ({ trust }) => -BRAND_TRUST * (1 - trust) },
} satisfies Record<string, { label: string; read: BrandSource }>

/** The level that a company goes toward if nothing changes. */
export const getDeservedBrand = (company: CompanyState, goods: GoodsState): number =>
  limitLevel(
    Object.values<{ read: BrandSource }>(BRAND_SOURCES).reduce(
      (sum, { read }) => sum + read(company, goods),
      USUAL_BRAND,
    ),
  )

// Day by day ------------------------------------------------------------------------------

/** Average level per good. A company that hardly anyone meets hardly counts. */
function getUsualBrands(state: GameState): Map<GoodId, number> {
  const sums = new Map<GoodId, { sum: number; weight: number }>()
  for (const company of Object.values(state.companies)) {
    const goodId = getMainGood(company)
    if (!goodId) continue
    const { sum, weight } = sums.get(goodId) ?? {
      sum: OUTSIDE_RIVALS * USUAL_BRAND,
      weight: OUTSIDE_RIVALS,
    }
    const own = Math.min(1, company.revenueAnnual / AGILE_BELOW)
    sums.set(goodId, { sum: sum + own * getBrand(company).level, weight: weight + own })
  }
  return new Map([...sums].map(([goodId, { sum, weight }]) => [goodId, sum / weight]))
}

/** What a leader could spend on marketing, compared with going on as before. */
function getMarketingOptions(company: CompanyState, goods: GoodsState): Option<number>[] {
  const { strength, price } = BRAND_KINDS[getBrandKind(company)]
  const profit = Math.max(0, company.netMargin) * company.revenueAnnual
  const usual = getUsualMarketing(company)
  const getWorth = (effort: number) =>
    (profit * (strength + price) * getMarketingPoints(company, goods, effort)) / 100 - effort * usual
  const { effort: current } = getBrand(company)
  const now = getWorth(current)
  return MARKETING_EFFORTS.filter((effort) => effort !== current).map((effort) => ({
    choice: effort,
    value: getWorth(effort) - now,
    scale: usual,
  }))
}

/**
 * Once per market day: levels move toward what companies deserve. Now and then a leader
 * decides about marketing. For the main company the player does. The luck of leaders is
 * their own, so it never changes the market.
 */
export function updateBrands(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const day = state.tick / TICKS_PER_DAY
  const usualBrands = getUsualBrands(state)
  let chance = forkRng((state.rngState ^ 0x62726e64) >>> 0).own
  const companies: GameState['companies'] = {}
  for (const [index, [id, company]] of Object.entries(state.companies).entries()) {
    // Each has luck of its own, or the player's company would change that of all behind it.
    const luck = forkRng(chance)
    chance = luck.rngState
    const before = getBrand(company)
    let { effort } = before
    const { leader } = company
    if (
      leader &&
      (day + index) % MARKETING_PLAN_DAYS === 0 &&
      BRAND_KINDS[getBrandKind(company)].marketing &&
      getControl(state.companies, id) !== 'main'
    ) {
      const decision = decide(luck.own, getMarketingOptions(company, state.goods), leader.skill)
      effort = decision.picked?.choice ?? effort
    }
    const gap = getDeservedBrand(company, state.goods) - before.level
    const level = before.level + (gap * (gap > 0 ? BRAND_GAIN : BRAND_LOSS)) / DAYS_PER_YEAR
    const usual = usualBrands.get(getMainGood(company) ?? '') ?? USUAL_BRAND
    companies[id] = { ...company, brand: { level, usual, effort } }
  }
  return { ...state, companies }
}
