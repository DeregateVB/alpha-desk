import { MAX_BUSINESS_DEMAND, QUALITY_BASE, QUALITY_DELAY_DAYS, TICKS_PER_DAY } from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import type {
  CompanyId,
  CompanyState,
  GameModifiers,
  GameState,
  GoodId,
  GoodQuality,
  GoodsState,
  JournalEntry,
} from '../types/game'
import { record } from './journal'
import { getMarket } from './listings'
import { getAppeal, getLineQuality, getQualityDemand, shareOutSupply } from './quality'

/**
 * Once per market day: what every line makes, and who wants it. Demand exists for each
 * level on its own. A level that is sold out sells better and at a better price, and
 * one that nobody can use stays on the shelf.
 */
export function updateQuality(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const companies = updateLevels(state.companies)
  const goods = { ...state.goods }
  for (const [goodId, supply] of getSupply(companies)) {
    const good = goods[goodId]
    if (!good) continue
    const quality = getNextQuality(supply, getQualityDemand(companies, goodId), good.quality)
    goods[goodId] = { ...good, quality }
  }
  return reportBreakthroughs({ ...state, companies, goods }, state.goods)
}

/** All of them see the suppliers of yesterday, so chains that go in circles have no start. */
function updateLevels(before: GameState['companies']): GameState['companies'] {
  const changed: GameState['companies'] = {}
  for (const [id, company] of Object.entries(before)) {
    const levels = company.lines.map((line) => getLineQuality(before, line))
    if (levels.every((level, index) => level === company.lines[index]?.quality)) continue
    const lines = company.lines.map((line, index) => ({
      ...line,
      quality: levels[index] ?? line.quality,
    }))
    changed[id] = { ...company, lines }
  }
  return Object.keys(changed).length > 0 ? { ...before, ...changed } : before
}

interface Supply {
  /** Dollars per year, from level 1. */
  levels: number[]
  profit: number
}

function getSupply(companies: Readonly<Record<CompanyId, CompanyState>>): Map<GoodId, Supply> {
  const goods = new Map<GoodId, Supply>()
  for (const { lines, revenueAnnual, netMargin } of Object.values(companies)) {
    for (const { goodId, share, quality } of lines) {
      const supply = goods.get(goodId) ?? { levels: [], profit: 0 }
      const sales = revenueAnnual * share
      while (supply.levels.length < quality) supply.levels.push(0)
      supply.levels[quality - 1] = (supply.levels[quality - 1] ?? 0) + sales
      supply.profit += sales * Math.max(0, netMargin)
      goods.set(goodId, supply)
    }
  }
  return goods
}

const getSum = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0)

/** Moves a part of the way to what supply and demand want today. */
function getNextQuality(
  { levels, profit }: Supply,
  business: readonly number[],
  before: GoodQuality | undefined,
): GoodQuality {
  const total = getSum(levels)
  if (!(total > 0)) return before ?? { usual: 1, margin: 0, record: 1, pressure: [] }
  const supply = levels.map((sales) => sales / total)
  const appeal = getSum(supply.map((share, index) => share * getAppeal(index + 1)))
  const usual = Math.max(1, Math.exp(appeal) - QUALITY_BASE)
  const targets = getPressures(supply, getNeeds(levels.length, business, total))
  const now = before ?? { usual, margin: profit / total, record: 1, pressure: [] }
  const move = (from: number, to: number) => from + (to - from) / QUALITY_DELAY_DAYS
  return {
    usual: move(now.usual, usual),
    margin: move(now.margin, profit / total),
    record: Math.max(now.record, levels.length),
    pressure: targets.map((target, index) => move(now.pressure[index] ?? 0, target)),
  }
}

/**
 * What buyers want, as shares of everything on sale. Companies want what they can make
 * use of. Everyone else is spread evenly, from those who take the simplest to those who
 * want more than anyone makes yet. So low levels always keep some buyers.
 */
function getNeeds(best: number, business: readonly number[], supplied: number): number[] {
  const businessTotal = getSum(business)
  const businessShare = Math.min(MAX_BUSINESS_DEMAND, businessTotal / supplied)
  return Array.from({ length: Math.max(best + 1, business.length) }, (_, index) => {
    const companies = businessTotal > 0 ? (business[index] ?? 0) / businessTotal : 0
    const others = index <= best ? 1 / (best + 1) : 0
    return businessShare * companies + (1 - businessShare) * others
  })
}

/**
 * How wanted each level is, from -1 to 1. Above 0 there are buyers left over, below 0
 * a part of it finds none. The average over all sales is 0: what one level wins,
 * others lose.
 */
export function getPressures(supply: readonly number[], needs: readonly number[]): number[] {
  const { sold, unmet } = shareOutSupply(needs, supply)
  let waiting = 0
  const raw = supply.map((amount, index) => {
    waiting += unmet[index] ?? 0
    const unsold = amount > 0 ? 1 - (sold[index] ?? 0) / amount : 0
    return (waiting > 1e-9 ? waiting / (waiting + amount) : 0) - unsold
  })
  const average = getSum(raw.map((pressure, index) => pressure * (supply[index] ?? 0)))
  return raw.map((pressure) => Math.min(1, Math.max(-1, pressure - average)))
}

/** The first listed company in the world that reaches a level is news. */
function reportBreakthroughs(state: GameState, before: GoodsState): GameState {
  const { byId } = getMarket(state)
  let next = state
  for (const [id, { lines }] of Object.entries(state.companies)) {
    if (!byId.has(id)) continue
    for (const { goodId, quality } of lines) {
      const known = before[goodId]?.quality?.record ?? quality
      if (quality <= known || next.journal.some((entry) => isSame(entry, goodId, state.tick))) continue
      const label = `First to make ${GOODS_BY_ID.get(goodId)?.name.toLowerCase()} of quality ${quality}`
      next = record(next, { kind: 'breakthrough', subjectId: goodId, label, targetId: id })
    }
  }
  return next
}

const isSame = ({ kind, subjectId, tick }: JournalEntry, goodId: GoodId, now: number): boolean =>
  tick === now && kind === 'breakthrough' && subjectId === goodId
