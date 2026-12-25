import {
  BANKRUPTCY_LOSS_DAYS,
  CONTRACT_PRICE_WEIGHT,
  TRADE_ALL_CUSTOMERS,
  TRADE_CHANGE_COST,
  TRADE_COVER,
  TRADE_DEPENDENCE,
  TRADE_INPUTS,
  TRADE_LARGEST_CUSTOMER,
  TRADE_LATE_COST,
  TRADE_LEADER_LOSS,
  TRADE_LOST_SALES,
  TRADE_MONEY_LOSS,
  TRADE_PATIENCE_DAYS,
  TRADE_RUSH_COST,
  TRADE_SAFETY,
  TRADE_SLACK,
  TRADE_SMALLEST,
  TRADE_STRAIN_LOSS,
  TRADE_TROUBLE_DISCOUNT,
  TRADE_USUAL_LATE,
} from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import type {
  CompanyId,
  CompanyState,
  CompanyTrade,
  GameState,
  GoodId,
  GoodsState,
  TradeContract,
  TradeTroubleId,
} from '../types/game'
import type { Option } from './decision'
import { getBossSkill } from './bosses'
import { getGoodPrice, getRecipe } from './goods'

/**
 * Facts about contracts between companies: who needs what, who can deliver, what a contract is
 * worth, and why one fails. `trade.ts` signs and ends them.
 */

export const TRANSPORT: GoodId = 'transport'

/** The skill of a boss that nobody knows more about. */
const USUAL_SKILL = 50

/** Where a head of operations plans the deliveries, this part of it is up to them. */
const OPERATIONS_PART = 0.7

const getPlanningLoss = (skill: number): number => TRADE_LEADER_LOSS * Math.max(0, 1 - skill / USUAL_SKILL)

// Trouble ---------------------------------------------------------------------------------

export interface TradeTrouble {
  id: TradeTroubleId
  /** Follows "because". */
  because: string
  /** Part of its deliveries that fail because of it, from 0 to 1. */
  read: (company: CompanyState, suppliers: readonly TradeContract[]) => number
}

/**
 * Everything that keeps a company from delivering what it promised. Staff, strikes or machines
 * would be one more entry each. All of it is true of the company already, so a reader who
 * looks closely can see a contract fail before it does.
 */
export const TRADE_TROUBLES: readonly TradeTrouble[] = [
  {
    id: 'strain',
    because: 'it grew faster than its team can handle',
    read: ({ strain }) => TRADE_STRAIN_LOSS * Math.min(1, strain),
  },
  {
    id: 'money',
    because: 'it runs out of money',
    read: ({ lossDays }) => TRADE_MONEY_LOSS * Math.min(1, lossDays / BANKRUPTCY_LOSS_DAYS),
  },
  {
    id: 'leader',
    because: 'its boss plans badly',
    read: (company) =>
      (getBossSkill(company, 'growth') === null ? 1 : 1 - OPERATIONS_PART) *
      getPlanningLoss(company.leader?.skill ?? USUAL_SKILL),
  },
  {
    id: 'operations',
    because: 'its head of operations plans badly',
    read: (company) => {
      const skill = getBossSkill(company, 'growth')
      return skill === null ? 0 : OPERATIONS_PART * getPlanningLoss(skill)
    },
  },
  {
    id: 'supplies',
    because: 'its own suppliers are late',
    read: (company, suppliers) =>
      Math.min(1, suppliers.reduce((sum, contract) => sum + getHeldBack(company, contract), 0)),
  },
]

/** How much of what a customer makes waits for one contract. */
export function getHeldBack({ lines }: CompanyState, { goodId, delivered }: TradeContract): number {
  const isKey = lines.some((line) => getRecipe(line.goodId).some((input) => input.goodId === goodId && input.key))
  const kind = goodId === TRANSPORT ? 'transport' : isKey ? 'key' : 'other'
  return TRADE_DEPENDENCE[kind] * (1 - delivered)
}

export interface Delivery {
  /** Part of its promises that a company can keep today. */
  able: number
  /** What stands in the way, the largest first. */
  troubles: { trouble: TradeTrouble; loss: number }[]
}

export function getDelivery(company: CompanyState, suppliers: readonly TradeContract[]): Delivery {
  const troubles = TRADE_TROUBLES.map((trouble) => ({ trouble, loss: trouble.read(company, suppliers) }))
    .filter(({ loss }) => loss > 0)
    .sort((a, b) => b.loss - a.loss)
  return { able: troubles.reduce((able, { loss }) => able * (1 - loss), 1), troubles }
}

// Needs and offers ------------------------------------------------------------------------

export interface TradeNeed {
  goodId: GoodId
  /** Dollars per year at normal prices that a contract should cover. */
  volumeAnnual: number
}

/** What a company wants contracts for: its transport and the inputs that matter most. */
export function getTradeNeeds({ lines, revenueAnnual, netMargin }: CompanyState): TradeNeed[] {
  const shares = new Map<GoodId, { share: number; weight: number }>()
  for (const line of lines) {
    for (const { goodId, share, key } of getRecipe(line.goodId)) {
      if (!GOODS_BY_ID.get(goodId)?.sector) continue
      const known = shares.get(goodId) ?? { share: 0, weight: 0 }
      const part = line.share * share
      shares.set(goodId, { share: known.share + part, weight: known.weight + part * (key ? 2 : 1) })
    }
  }
  const costs = revenueAnnual * Math.max(0, 1 - netMargin)
  const inputs = [...shares]
    .filter(([goodId]) => goodId !== TRANSPORT)
    .sort(([, a], [, b]) => b.weight - a.weight)
    .slice(0, TRADE_INPUTS)
  const transport = shares.get(TRANSPORT)
  return [...inputs, ...(transport ? [[TRANSPORT, transport] as const] : [])].map(([goodId, { share }]) => ({
    goodId,
    volumeAnnual: TRADE_COVER * share * costs,
  }))
}

/** What a company sells of a good per year. */
export const getSales = ({ lines, revenueAnnual }: CompanyState, goodId: GoodId): number =>
  revenueAnnual * lines.reduce((sum, line) => sum + (line.goodId === goodId ? line.share : 0), 0)

export interface TradeOffer {
  supplierId: CompanyId
  volumeAnnual: number
  price: number
}

/**
 * What a customer could sign with one supplier. Null if there is no room. Whoever has trouble
 * offers a better price, which tempts those who do not look closely.
 */
export function getTradeOption(
  { goods }: { goods: GoodsState },
  need: TradeNeed,
  supplier: { id: CompanyId; company: CompanyState; able: number; promised: number },
  currentId: CompanyId | undefined,
): Option<TradeOffer> | null {
  const sales = getSales(supplier.company, need.goodId)
  const room = Math.min(TRADE_LARGEST_CUSTOMER * sales, TRADE_ALL_CUSTOMERS * sales - supplier.promised)
  const volumeAnnual = Math.min(need.volumeAnnual, room)
  if (!(volumeAnnual > TRADE_SMALLEST * need.volumeAnnual)) return null
  const trouble = 1 - supplier.able
  const discount = TRADE_TROUBLE_DISCOUNT * trouble
  // Both think that a part of an unusual price is gone soon.
  const price = (1 + (getGoodPrice({ goods }, need.goodId) - 1) * CONTRACT_PRICE_WEIGHT) * (1 - discount)
  const risk = TRADE_RUSH_COST * trouble
  const change = currentId && currentId !== supplier.id ? TRADE_CHANGE_COST : 0
  return {
    choice: { supplierId: supplier.id, volumeAnnual, price },
    value: volumeAnnual * (TRADE_SAFETY + discount - risk - change),
    scale: volumeAnnual * TRADE_SAFETY,
    temptation: volumeAnnual * risk,
    isKnown: currentId === supplier.id,
  }
}

// Results ---------------------------------------------------------------------------------

/** What all contracts do to the results of each company, by its id. */
export function getTradeResults(
  state: Pick<GameState, 'goods' | 'trade'>,
): ReadonlyMap<CompanyId, CompanyTrade> {
  const results = new Map<CompanyId, CompanyTrade>()
  const add = (id: CompanyId, lateAnnual: number, swing: number) => {
    const known = results.get(id) ?? { lateAnnual: 0, swing: 0 }
    results.set(id, { lateAnnual: known.lateAnnual + lateAnnual, swing: known.swing + swing })
  }
  for (const { supplierId, customerId, goodId, volumeAnnual, price, delivered, isBroken } of state.trade) {
    const late = volumeAnnual * (1 - delivered - TRADE_USUAL_LATE)
    // What one of them gains by the fixed price, the other loses.
    const swing = isBroken ? 0 : volumeAnnual * delivered * (getGoodPrice(state, goodId) - price)
    add(customerId, late * TRADE_RUSH_COST, swing)
    if (!isBroken) add(supplierId, late * TRADE_LATE_COST, -swing)
  }
  return results
}

/** After a merger, the buyer keeps the promises of both. */
export const inheritContracts = (
  trade: readonly TradeContract[],
  goneId: CompanyId,
  heirId: CompanyId,
): TradeContract[] =>
  trade
    .map((contract) => ({
      ...contract,
      supplierId: contract.supplierId === goneId ? heirId : contract.supplierId,
      customerId: contract.customerId === goneId ? heirId : contract.customerId,
    }))
    .filter(({ supplierId, customerId }) => supplierId !== customerId)

// What is still to come ------------------------------------------------------------------

/** Part of its sales that a supplier is going to lose, and in how many days. */
export interface ComingLoss {
  share: number
  days: number
}

const comingLosses = new WeakMap<readonly TradeContract[], ReadonlyMap<CompanyId, ComingLoss[]>>()

/**
 * Contracts that break within so many days if nothing gets better. It is the hidden truth, so
 * only a `Signal` may read it. Worked out once a day, because the list is replaced and never edited.
 */
export function getComingLosses({ trade, companies }: Pick<GameState, 'trade' | 'companies'>): ReadonlyMap<CompanyId, ComingLoss[]> {
  const known = comingLosses.get(trade)
  if (known) return known
  const supplies = new Map<CompanyId, TradeContract[]>()
  for (const contract of trade) supplies.set(contract.customerId, [...(supplies.get(contract.customerId) ?? []), contract])
  const losses = new Map<CompanyId, ComingLoss[]>()
  for (const { supplierId, goodId, volumeAnnual, owed, isBroken } of trade) {
    const supplier = companies[supplierId]
    if (!supplier || supplier.factory || isBroken) continue
    const missing = 1 - getDelivery(supplier, supplies.get(supplierId) ?? []).able - TRADE_SLACK
    if (missing <= 0) continue
    const lost = Math.min(volumeAnnual * TRADE_LOST_SALES, getSales(supplier, goodId) / 2)
    const loss = { share: lost / supplier.revenueAnnual, days: Math.max(0, TRADE_PATIENCE_DAYS - owed) / missing }
    losses.set(supplierId, [...(losses.get(supplierId) ?? []), loss])
  }
  comingLosses.set(trade, losses)
  return losses
}
