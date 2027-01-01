import {
  COMMODITIES,
  COMMODITY_EDGE,
  COMMODITY_NOTE_FROM,
  INPUT_WARNING_FROM,
  MOST_COMMODITY_PUSH,
  MOST_OIL_MOOD,
  OIL_MOOD,
  SHOCK_DAYS,
  SHOCK_EVERY_DAYS,
} from '../data/commodities'
import { DESK_HORIZON_DAYS, TICKS_PER_DAY } from '../data/config'
import { GOODS } from '../data/goods'
import type { CommodityState, CompanyState, GameModifiers, GameState, GoodId, StockDefinition } from '../types/game'
import { getCreditRegime } from './credit'
import { getGoodPrice, getNeed } from './goods'
import { forecastGoods } from './goodsMarket'
import { nextUniform } from './rng'
import { isFeatureOn } from './switches'

/**
 * The side market of raw materials. Their price is that of the good itself, so costs, companies and
 * factories already feel it. Here is only what moves them besides: the mood of the market, dear money
 * and shocks, and what a trader or a screen can tell from them.
 */

export const createCommodities = (seed: number): CommodityState => ({ rngState: (seed ^ 0x6b1d3a95) >>> 0, shocks: [] })

/** One source of `goodsMarket.ts`. */
export function getCommodityPushes(state: GameState): Record<GoodId, number> {
  if (!isFeatureOn('commodities')) return {}
  const credit = getCreditRegime(state)
  const dear = credit === 'credit_stress' ? 1 : credit === 'easing' ? -1 : 0
  return Object.fromEntries(
    COMMODITIES.map(({ goodId, regimePush, creditPush }) => {
      const shocks = state.commodities.shocks.reduce((sum, s) => (s.goodId === goodId && s.endsTick > state.tick ? sum + s.push : sum), 0)
      const push = (regimePush[state.macro.regimeId] ?? 0) + dear * creditPush + shocks
      return [goodId, Math.max(-MOST_COMMODITY_PUSH, Math.min(MOST_COMMODITY_PUSH, push))]
    }),
  )
}

/** Once per market day, before the prices of goods move. */
export function updateCommodities(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  let { rngState } = state.commodities
  const roll = (): number => {
    const next = nextUniform(rngState)
    rngState = next.rngState
    return next.value
  }
  const shocks = state.commodities.shocks.filter(({ endsTick }) => endsTick > state.tick)
  for (const { goodId, shocks: kinds } of COMMODITIES) {
    const happens = roll() < 1 / SHOCK_EVERY_DAYS
    const kind = kinds[Math.floor(roll() * kinds.length)]
    const days = SHOCK_DAYS.from + roll() * (SHOCK_DAYS.to - SHOCK_DAYS.from)
    if (happens && kind && !shocks.some((s) => s.goodId === goodId)) {
      shocks.push({ goodId, title: kind.title, push: kind.push, endsTick: state.tick + Math.round(days) * TICKS_PER_DAY })
    }
  }
  return { ...state, commodities: { rngState, shocks } }
}

/** What a trader can expect of a commodity over the time they think ahead, as a log move. */
export function getCommodityMove(state: GameState): (goodId: GoodId) => number {
  let later: ReturnType<typeof forecastGoods> | undefined
  return (goodId) => {
    later ??= forecastGoods(state, [DESK_HORIZON_DAYS])
    return COMMODITY_EDGE * Math.log((later[0]?.[goodId]?.price ?? 1) / getGoodPrice(state, goodId))
  }
}

/** One source of `forces.ts`: dear oil weighs on the mood of every stock outside Energy. */
export function commodityForces(state: GameState): (def: StockDefinition) => readonly { driftAnnual: number }[] {
  const off = isFeatureOn('commodities') ? getGoodPrice(state, 'oil') - 1 : 0
  const driftAnnual = Math.max(-MOST_OIL_MOOD, Math.min(MOST_OIL_MOOD, -OIL_MOOD * off))
  const mood = driftAnnual === 0 ? [] : [{ driftAnnual }]
  return (def) => (def.sector === 'Energy' ? [] : mood)
}

/** Share of the costs of each industry that goes into a good, on average over what it makes. */
const NEEDS_BY_SECTOR: ReadonlyMap<GoodId, ReadonlyArray<readonly [string, number]>> = new Map(
  COMMODITIES.map(({ goodId, sector: own }) => {
    const bySector = new Map<string, number[]>()
    for (const { id, sector } of GOODS) if (sector && sector !== own) bySector.set(sector, [...(bySector.get(sector) ?? []), getNeed(id, goodId)])
    const needs = [...bySector].map(([sector, list]) => [sector, list.reduce((a, b) => a + b, 0) / list.length] as const)
    return [goodId, needs.sort((a, b) => b[1] - a[1])]
  }),
)

export interface CommodityView {
  goodId: GoodId
  name: string
  ticker: string
  /** Off its usual price: 0.12 is 12% dear. */
  change: number
  /** What is going on, and whom it helps and hurts. Null while it is near usual. */
  note: string | null
}

export function getCommodityViews(state: GameState): CommodityView[] {
  if (!isFeatureOn('commodities')) return []
  return COMMODITIES.map(({ goodId, name, ticker, sector }) => {
    const change = getGoodPrice(state, goodId) - 1
    const shock = state.commodities.shocks.find((s) => s.goodId === goodId && s.endsTick > state.tick)
    const hurt = NEEDS_BY_SECTOR.get(goodId)?.[0]
    const percent = `${change >= 0 ? '+' : ''}${Math.round(change * 100)}%`
    const effect =
      Math.abs(change) < COMMODITY_NOTE_FROM || !hurt
        ? null
        : change > 0
          ? `${name} ${percent} lifts ${sector} and trims the margin of ${hurt[0]}`
          : `${name} ${percent} weighs on ${sector} and helps the margin of ${hurt[0]}`
    return { goodId, name, ticker, change, note: [shock?.title, effect].filter(Boolean).join('. ') || null }
  })
}

/**
 * Raw materials that are changing what a company pays, along its whole chain. It only tells: the cost itself is
 * part of the results of the company and is paid from its own account.
 */
export function getInputNotes(state: GameState, { lines }: Pick<CompanyState, 'lines'>): string[] {
  if (!isFeatureOn('commodities')) return []
  return COMMODITIES.flatMap(({ goodId, name }) => {
    const change = getGoodPrice(state, goodId) - 1
    const effect = change * lines.reduce((sum, line) => sum + line.share * getNeed(line.goodId, goodId), 0)
    if (Math.abs(effect) < INPUT_WARNING_FROM) return []
    const size = `up to ${Math.round(Math.abs(effect) * 100)}%`
    return [`${name} ${change > 0 ? '+' : ''}${Math.round(change * 100)}%: your costs ${effect > 0 ? 'rise' : 'fall'} by ${size} little by little.`]
  })
}
