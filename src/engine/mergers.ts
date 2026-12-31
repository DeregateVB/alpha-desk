import {
  DAYS_PER_YEAR,
  MERGER_CASH_SHARE,
  MERGER_LARGEST_SHARE,
  MERGER_MIN_BUYER,
  MERGER_PULL,
  MERGER_RATE,
  MERGER_SAVINGS,
  MERGER_STRAIN,
  MERGER_SWINGS,
  MERGER_TICKS,
  MERGER_TROUBLE,
  RUMOUR_HOPE,
  RUMOUR_TICKS,
  RUMOUR_TRUE,
  TICKS_PER_DAY,
} from '../data/config'
import { MERGERS, MERGERS_BY_ID } from '../data/mergers'
import type {
  AssetId,
  CompanyId,
  CompanyState,
  DealState,
  GameModifiers,
  GameState,
  Merger,
  MergerNeed,
  ProductLine,
  StockDefinition,
} from '../types/game'
import { getReserves, getResults } from './company'
import type { ForceSource } from './forces'
import { record } from './journal'
import { getMarket } from './listings'
import { getControl } from './ownership'
import { createRolls } from './rng'
import { absorbStock } from './stockMarket'
import { isFeatureOn } from './switches'

/**
 * Listed companies that buy each other. A deal is public at once, and the price of the smaller
 * one goes to the offer. When it closes, holders get cash or shares of the buyer, and the
 * business, the know-how and the customers go on in one company.
 */

interface Side {
  def: StockDefinition
  company: CompanyState
  marketCap: number
}

/** What has to be true between two companies of the same industry. */
const IS_TRUE: Readonly<Record<MergerNeed, (state: GameState, buyer: Side, target: Side) => boolean>> = {
  losses: (state, _buyer, { company }) =>
    getReserves(company) < MERGER_TROUBLE && getResults(state, company).profitAnnual < 0,
  betterProduct: (_state, buyer, target) =>
    target.company.lines.some(({ goodId, technology }) =>
      buyer.company.lines.some((line) => line.goodId === goodId && line.technology < technology),
    ),
  sameProduct: (_state, buyer, target) =>
    target.company.lines.some(({ goodId }) => buyer.company.lines.some((line) => line.goodId === goodId)),
}

/** What one share of the smaller company brings today. 0 if the buyer has no price any more. */
export const getOffer = (state: GameState, { buyerId, pay, amount }: Merger): number =>
  pay === 'cash' ? amount : amount * (state.assets[buyerId]?.price ?? 0)

/** What is known about a deal that would end this stock, or that this company pays for. */
export function getDealState({ mergers }: Pick<GameState, 'mergers'>, id: AssetId): DealState {
  const merger = mergers.find(({ buyerId, targetId }) => buyerId === id || targetId === id)
  return !merger ? 'none' : merger.isRumour ? 'rumor' : 'pending'
}

/** On a rumour alone, people pay only a part of what the offer would bring on top. */
const getHoped = (offer: number, { reasonId, isRumour }: Merger): number =>
  isRumour ? offer / (1 + (MERGERS_BY_ID.get(reasonId)?.premium ?? 0)) ** (1 - RUMOUR_HOPE) : offer

/** Nobody sells below the offer any more, and nobody pays more. */
export const mergerForces: ForceSource = (state) => {
  if (!isFeatureOn('mergers')) return () => []
  const offers = new Map<AssetId, Merger>(state.mergers.map((merger) => [merger.targetId, merger]))
  return ({ id }) => {
    const merger = offers.get(id)
    const price = state.assets[id]?.price
    const offer = merger ? getHoped(getOffer(state, merger), merger) : 0
    if (!price || offer <= 0) return []
    return [{ driftAnnual: MERGER_PULL * Math.log(offer / price), volatilityMult: merger?.isRumour ? 1 : MERGER_SWINGS }]
  }
}

/** Everyone but companies that somebody plays, and those with a factory, which has sites and contracts. */
function getSide(state: GameState, def: StockDefinition): Side | null {
  const company = state.companies[def.id]
  const price = state.assets[def.id]?.price
  if (!company || !price || company.factory || company.ownerId !== null) return null
  if (getControl(state.companies, def.id) !== 'other') return null
  return { def, company, marketCap: price * def.company.sharesOutstanding }
}

const isHealthy = (state: GameState, { company }: Side): boolean =>
  company.lossDays === 0 && company.strain < 0.2 && getResults(state, company).profitAnnual > 0

/** Every pair with a reason. The buyer is much larger, but may not rule its industry. */
function findDeals(state: GameState): (Omit<Merger, 'closesTick'> & { weight: number })[] {
  const busy = new Set(state.mergers.flatMap(({ buyerId, targetId }) => [buyerId, targetId]))
  const sectors = new Map<string, Side[]>()
  for (const def of getMarket(state).stocks) {
    const side = busy.has(def.id) ? null : getSide(state, def)
    if (side) sectors.set(def.sector, [...(sectors.get(def.sector) ?? []), side])
  }
  return [...sectors.values()].flatMap((sides) => {
    const limit = MERGER_LARGEST_SHARE * sides.reduce((sum, { company }) => sum + company.revenueAnnual, 0)
    const buyers = sides.filter((side) => isHealthy(state, side))
    return sides.flatMap((target) => {
      const able = buyers.filter(
        (buyer) =>
          buyer.marketCap >= MERGER_MIN_BUYER * target.marketCap &&
          buyer.company.revenueAnnual + target.company.revenueAnnual <= limit,
      )
      return able.flatMap((buyer) => {
        const why = MERGERS.find(({ needs }) => IS_TRUE[needs](state, buyer, target))
        if (!why) return []
        const [price, buyerPrice] = [target.def, buyer.def].map(({ id }) => state.assets[id]?.price ?? 0)
        const offer = (price ?? 0) * (1 + why.premium)
        const isSmall = target.marketCap <= MERGER_CASH_SHARE * buyer.marketCap
        return {
          reasonId: why.id,
          buyerId: buyer.def.id,
          targetId: target.def.id,
          pay: isSmall ? ('cash' as const) : ('shares' as const),
          amount: isSmall ? offer : offer / (buyerPrice || 1),
          // Otherwise a company would be sold more often the more buyers there are.
          weight: why.weight / able.length,
        }
      })
    })
  })
}

/** One company out of two. It saves some fixed costs, but putting them together is hard work. */
export function joinCompanies(buyer: CompanyState, target: CompanyState): CompanyState {
  const revenueAnnual = buyer.revenueAnnual + target.revenueAnnual
  const part = target.revenueAnnual / revenueAnnual
  const lines: ProductLine[] = buyer.lines.map((line) => ({ ...line, share: line.share * (1 - part) }))
  for (const line of target.lines) {
    const share = line.share * part
    const index = lines.findIndex(({ goodId }) => goodId === line.goodId)
    const own = lines[index]
    if (!own) {
      lines.push({ ...line, share })
      continue
    }
    const total = own.share + share
    lines[index] = {
      ...own,
      share: total,
      quality: total > 0 ? (own.quality * own.share + line.quality * share) / total : own.quality,
      technology: Math.max(own.technology, line.technology),
    }
  }
  const fixedCostsAnnual =
    (buyer.fixedCostsAnnual ?? 0) + (target.fixedCostsAnnual ?? 0) * (1 - MERGER_SAVINGS)
  return {
    ...buyer,
    revenueAnnual,
    demandAnnual: buyer.demandAnnual + target.demandAnnual,
    netMargin: buyer.netMargin * (1 - part) + target.netMargin * part,
    ...(fixedCostsAnnual > 0 && { fixedCostsAnnual }),
    strain: Math.min(1, buyer.strain + MERGER_STRAIN * part),
    lines,
  }
}

const getName = (state: GameState, id: CompanyId): string => state.companies[id]?.name ?? 'A company'

/** The reason in words, for the news and the page of both companies. */
export function describeMerger(state: GameState, merger: Merger): string {
  const reason = MERGERS_BY_ID.get(merger.reasonId)?.reason ?? '{buyer} buys {target}.'
  return reason.replace('{buyer}', getName(state, merger.buyerId)).replace('{target}', getName(state, merger.targetId))
}

/** Somebody talks. Whether it is true shows only once it is over, so nobody can know before. */
const spread = (state: GameState, merger: Merger): GameState =>
  record({ ...state, mergers: [...state.mergers, { ...merger, isRumour: true, closesTick: state.tick + RUMOUR_TICKS }] }, {
    kind: 'mergerRumour',
    subjectId: merger.buyerId,
    label: `People say that ${getName(state, merger.buyerId)} may buy it`,
    targetId: merger.targetId,
  })

function settleRumour(state: GameState, { isRumour: _isRumour, ...merger }: Merger): GameState {
  const roll = createRolls(`rumour-${state.seed}-${state.tick}-${merger.targetId}`)
  if (roll() < RUMOUR_TRUE && canClose(state, merger)) return announce(state, { ...merger, closesTick: state.tick + MERGER_TICKS })
  return record(state, { kind: 'mergerFailed', subjectId: merger.buyerId, label: 'Nothing came of the talk about a sale', targetId: merger.targetId })
}

function announce(state: GameState, merger: Merger): GameState {
  return record({ ...state, mergers: [...state.mergers, merger] }, {
    kind: 'mergerPlanned',
    subjectId: merger.buyerId,
    label: describeMerger(state, merger),
    targetId: merger.targetId,
  })
}

/** Both have to be there still, and the buyer has to be able to pay. */
function canClose(state: GameState, { buyerId, targetId }: Merger): boolean {
  const { byId } = getMarket(state)
  const [buyer, target] = [buyerId, targetId].map((id) => {
    const def = byId.get(id)
    return def?.kind === 'stock' ? getSide(state, def) : null
  })
  return !!buyer && !!target && isHealthy(state, buyer)
}

function close(state: GameState, merger: Merger): GameState {
  const { buyerId, targetId, pay, amount } = merger
  const buyer = state.companies[buyerId]
  const target = state.companies[targetId]
  if (!buyer || !target || !canClose(state, merger)) {
    return record(state, {
      kind: 'mergerFailed',
      subjectId: buyerId,
      label: `${getName(state, buyerId)} no longer buys it`,
      targetId,
    })
  }
  const joined = joinCompanies(buyer, target)
  const next = absorbStock(state, targetId, buyerId, pay === 'cash' ? { cash: amount } : { shares: amount })
  const report = next.reports[buyerId]
  return record(
    {
      ...next,
      companies: { ...next.companies, [buyerId]: joined },
      // Bought sales are no growth that could go on.
      reports: report
        ? {
            ...next.reports,
            [buyerId]: { ...report, revenueAnnual: (report.revenueAnnual * joined.revenueAnnual) / buyer.revenueAnnual },
          }
        : next.reports,
    },
    {
      kind: 'merged',
      subjectId: targetId,
      label: `Now also owns ${target.name}`,
      targetId: buyerId,
    },
  )
}

/** Once per market day: deals close, and now and then a new one is announced. */
export function runMergers(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const due = state.mergers.filter(({ closesTick }) => closesTick <= state.tick)
  let next = state
  if (due.length > 0) {
    next = { ...next, mergers: state.mergers.filter((merger) => !due.includes(merger)) }
    for (const merger of due) next = merger.isRumour ? settleRumour(next, merger) : close(next, merger)
  }
  // Numbers of their own, so a day without a deal changes nothing else in the world.
  const roll = createRolls(`merger-${next.seed}-${next.tick}`)
  if (roll() >= MERGER_RATE / DAYS_PER_YEAR) return next

  const deals = findDeals(next)
  let left = roll() * deals.reduce((sum, { weight }) => sum + weight, 0)
  const chosen = deals.find(({ weight }) => (left -= weight) < 0)
  if (!chosen) return next
  const { weight: _weight, ...merger } = chosen
  return isFeatureOn('dealRumours') ? spread(next, { ...merger, closesTick: 0 }) : announce(next, { ...merger, closesTick: next.tick + MERGER_TICKS })
}
