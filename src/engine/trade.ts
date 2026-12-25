import {
  TICKS_PER_DAY,
  TRADE_BUFFER_DAYS,
  TRADE_FORGIVEN,
  TRADE_LOST_SALES,
  TRADE_MAKESHIFT,
  TRADE_NEWS_SHARE,
  TRADE_PATIENCE_DAYS,
  TRADE_SEARCH_TICKS,
  TRADE_TICKS,
  TRADE_SLACK,
} from '../data/config'
import type {
  CompanyId,
  CompanyState,
  CompanyTrade,
  GameModifiers,
  GameState,
  GoodId,
  TradeContract,
} from '../types/game'
import { decide } from './decision'
import { getGoodName } from './goods'
import { record } from './journal'
import { getAssetLabel, getMarket } from './listings'
import { multiplyDemand } from './products'
import { createRolls, hashText } from './rng'
import {
  getDelivery,
  getSales,
  getTradeNeeds,
  getTradeOption,
  getTradeResults,
  type Delivery,
  type TradeOffer,
} from './tradeContracts'

/**
 * Contracts between listed companies, once per market day. Trouble at a supplier, a carrier or
 * their own suppliers holds deliveries back. When too much is missing, the customer leaves and
 * takes its orders to somebody else. So trouble moves along the chain, one step after the
 * other, and gets weaker with each.
 */

type Trade = readonly TradeContract[]

/** The first troubles that explain a broken contract. More would only confuse. */
const SHOWN_REASONS = 2
/** Smaller troubles explain nothing. */
const SHOWN_LOSS = 0.04
const LEADER_SKILL = 50

const key = ({ customerId, goodId }: Pick<TradeContract, 'customerId' | 'goodId'>) => `${customerId}/${goodId}`

function groupByCustomer(trade: Trade): ReadonlyMap<CompanyId, TradeContract[]> {
  const groups = new Map<CompanyId, TradeContract[]>()
  for (const contract of trade) {
    const group = groups.get(contract.customerId)
    if (group) group.push(contract)
    else groups.set(contract.customerId, [contract])
  }
  return groups
}

/** Asks each company at most once. */
function readDeliveries(state: GameState): (id: CompanyId) => Delivery {
  const supplies = groupByCustomer(state.trade)
  const known = new Map<CompanyId, Delivery>()
  return (id) => {
    const company = state.companies[id]
    const delivery = known.get(id) ?? (company ? getDelivery(company, supplies.get(id) ?? []) : { able: 0, troubles: [] })
    known.set(id, delivery)
    return delivery
  }
}

/** Says why in words, and names whoever let the supplier down. */
export function explainFailure(state: GameState, supplierId: CompanyId): string {
  const { troubles } = readDeliveries(state)(supplierId)
  const reasons = troubles
    .filter(({ loss }, i) => i === 0 || loss >= SHOWN_LOSS)
    .slice(0, SHOWN_REASONS)
    .map(({ trouble }) => {
      if (trouble.id !== 'supplies') return trouble.because
      const [worst] = state.trade
        .filter(({ customerId }) => customerId === supplierId)
        .sort((a, b) => a.delivered - b.delivered)
      return worst ? `${getAssetLabel(state, worst.supplierId).name} let it down with ${getGoodName(worst.goodId).toLowerCase()}` : trouble.because
    })
  return reasons.join(', and ')
}

/**
 * Sales leave with a customer at once. Investors hear of it on the same day, so the last
 * report shrinks as well. Otherwise they would take it for the start of a long decline.
 */
function loseSales(state: GameState, id: CompanyId, contract: TradeContract, why: string): GameState {
  const company = state.companies[id]
  if (!company || company.factory) return state
  const { goodId, customerId, volumeAnnual } = contract
  const lost = Math.min(volumeAnnual * TRADE_LOST_SALES, getSales(company, goodId) / 2)
  const share = lost / company.revenueAnnual
  if (!(share > 0)) return state
  const kept = 1 - share
  const report = state.reports[id]
  const next: GameState = {
    ...state,
    companies: {
      ...state.companies,
      [id]: { ...changeDemand(company, goodId, -lost), revenueAnnual: company.revenueAnnual * kept },
    },
    reports: report
      ? {
          ...state.reports,
          [id]: { ...report, revenueAnnual: report.revenueAnnual * kept, profitAnnual: report.profitAnnual * kept },
        }
      : state.reports,
  }
  if (share < TRADE_NEWS_SHARE) return next
  const label = `Loses ${getAssetLabel(state, customerId).name} as a customer: ${why}`
  return record(next, { kind: 'contractLost', subjectId: customerId, label, targetId: id })
}

/** Orders of a new customer. The team still has to grow with them. */
function winSales(state: GameState, id: CompanyId, contract: TradeContract): GameState {
  const company = state.companies[id]
  if (!company || company.factory) return state
  const { goodId, customerId, volumeAnnual } = contract
  const won = volumeAnnual * TRADE_LOST_SALES
  const next = { ...state, companies: { ...state.companies, [id]: changeDemand(company, goodId, won) } }
  if (won / company.revenueAnnual < TRADE_NEWS_SHARE) return next
  const label = `Now supplies ${getAssetLabel(state, customerId).name} with ${getGoodName(goodId).toLowerCase()}`
  return record(next, { kind: 'contractWon', subjectId: customerId, label, targetId: id })
}

function changeDemand(company: CompanyState, goodId: GoodId, salesAnnual: number): CompanyState {
  const sales = getSales(company, goodId)
  if (sales <= 0) return company
  return multiplyDemand(company, (line) => (line.goodId === goodId ? Math.max(0, 1 + salesAnnual / sales) : 1))
}

/** Deliveries go on, late or not, and customers who have waited too long leave. */
function deliver(state: GameState): GameState {
  const read = readDeliveries(state)
  const trade: TradeContract[] = []
  const ended: { contract: TradeContract; why: string }[] = []
  for (const contract of state.trade) {
    const { supplierId, customerId } = contract
    if (!state.companies[customerId]) {
      if (!contract.isBroken) ended.push({ contract, why: 'it went bankrupt' })
      continue
    }
    if (contract.isBroken) {
      trade.push(contract)
      continue
    }
    const leave = { ...contract, isBroken: true as const, delivered: TRADE_MAKESHIFT, endTick: state.tick + TRADE_SEARCH_TICKS }
    if (!state.companies[supplierId]) {
      trade.push(leave)
      continue
    }
    const delivered = contract.delivered + (read(supplierId).able - contract.delivered) / TRADE_BUFFER_DAYS
    const missing = 1 - delivered - TRADE_SLACK
    const owed = Math.max(0, contract.owed + (missing > 0 ? missing : -TRADE_FORGIVEN))
    if (owed > TRADE_PATIENCE_DAYS) {
      trade.push(leave)
      ended.push({ contract, why: explainFailure(state, supplierId) })
    } else {
      trade.push({ ...contract, delivered, owed })
    }
  }
  return ended.reduce<GameState>(
    (next, { contract, why }) => loseSales(next, contract.supplierId, contract, why),
    { ...state, trade },
  )
}

/** Whoever has no contract for something important signs one. Its boss picks the supplier. */
function sign(state: GameState): GameState {
  const { stocks } = getMarket(state)
  const due = new Map<string, TradeContract>()
  const running: TradeContract[] = []
  for (const contract of state.trade) {
    if (contract.endTick <= state.tick) due.set(key(contract), contract)
    else running.push(contract)
  }
  const covered = new Set(running.map(key))
  // Companies with a factory have sites of their own to look after, and sign for themselves.
  const members = stocks.flatMap(({ id }) => {
    const company = state.companies[id]
    return company && !company.factory ? [{ id, company }] : []
  })
  const needs = members.flatMap(({ id, company }) =>
    getTradeNeeds(company)
      .filter(({ goodId }) => !covered.has(key({ customerId: id, goodId })))
      .map((need) => ({ id, company, need })),
  )
  if (needs.length === 0) return due.size > 0 ? { ...state, trade: running } : state

  const read = readDeliveries(state)
  const promised = new Map<string, number>()
  const promise = ({ supplierId, goodId, volumeAnnual }: TradeContract) => {
    const seller = `${supplierId}/${goodId}`
    promised.set(seller, (promised.get(seller) ?? 0) + volumeAnnual)
  }
  running.filter(({ isBroken }) => !isBroken).forEach(promise)
  const makers = new Map<GoodId, typeof members>()
  for (const member of members) {
    for (const { goodId } of member.company.lines) makers.set(goodId, [...(makers.get(goodId) ?? []), member])
  }

  const trade = [...running]
  const moves: { from: TradeContract; to: TradeContract }[] = []
  for (const { id, company, need } of needs) {
    const { goodId } = need
    const before = due.get(key({ customerId: id, goodId }))
    const current = before?.isBroken ? undefined : before?.supplierId
    const options = (makers.get(goodId) ?? []).flatMap((maker) => {
      if (maker.id === id || (before?.isBroken && maker.id === before.supplierId)) return []
      const supplier = { ...maker, able: read(maker.id).able, promised: promised.get(`${maker.id}/${goodId}`) ?? 0 }
      return getTradeOption(state, need, supplier, current) ?? []
    })
    if (options.length === 0) continue
    // Luck of its own, so that nobody else's changes with the number of contracts.
    const text = `trade-${state.seed}-${state.tick}-${id}-${goodId}`
    const { picked } = decide<TradeOffer>(hashText(text), options, company.leader?.skill ?? LEADER_SKILL)
    if (!picked) continue
    const [shortest, longest] = TRADE_TICKS
    const length = shortest + createRolls(`${text}-length`)() * (longest - shortest)
    const contract: TradeContract = {
      ...picked.choice,
      customerId: id,
      goodId,
      endTick: state.tick + Math.round(length / TICKS_PER_DAY) * TICKS_PER_DAY,
      delivered: 1,
      owed: 0,
    }
    promise(contract)
    trade.push(contract)
    if (before && before.supplierId !== contract.supplierId) moves.push({ from: before, to: contract })
  }
  return moves.reduce<GameState>((next, { from, to }) => {
    // Who broke a contract has lost the customer already.
    if (from.isBroken) return winSales(next, to.supplierId, to)
    // The same orders for both, or sales would vanish when the new contract is smaller.
    const volumeAnnual = Math.min(from.volumeAnnual, to.volumeAnnual)
    const left = loseSales(next, from.supplierId, { ...from, volumeAnnual }, 'somebody else made a better offer')
    return winSales(left, to.supplierId, { ...to, volumeAnnual })
  }, { ...state, trade })
}

/** Smaller changes than this part of the sales wait, because a company that changes is worked out anew. */
const SMALLEST_CHANGE = 0.0003

const isClose = (a: CompanyTrade | undefined, b: CompanyTrade | undefined, revenueAnnual: number): boolean =>
  !!a === !!b &&
  Math.abs((a?.lateAnnual ?? 0) - (b?.lateAnnual ?? 0)) + Math.abs((a?.swing ?? 0) - (b?.swing ?? 0)) <= SMALLEST_CHANGE * revenueAnnual

/** Companies carry the sum of their contracts, because their results know no other state. */
function shareResults(state: GameState): GameState {
  const results = getTradeResults(state)
  const companies = { ...state.companies }
  for (const [id, company] of Object.entries(companies)) {
    const trade = results.get(id)
    if (!isClose(trade, company.trade, company.revenueAnnual)) companies[id] = { ...company, trade }
  }
  return { ...state, companies }
}

export function runTrade(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  return shareResults(sign(deliver(state)))
}
