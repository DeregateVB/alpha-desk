import { DEAL_RESULTS, EARLY_KEEP_DAYS, TICKS_PER_DAY } from '../data/config'
import type { DealHeld, DeskPosition, GameState, Stake, StaffMember, StockDefinition } from '../types/game'
import { FIRM_ID, getAccount, setAccount } from './accounts'
import { getKeepDays, isStake } from './deals'
import { closePosition, logTrade } from './desk/orders'
import { DEAL } from './desk/trader'
import { getFreeHolding } from './positions'
import type { Offer } from './sellers'
import { noteResult } from './staffReports'

/** Carries out what a dealmaker decided, and writes down how it went. */

/** The deal is over. `money` is what it brought after what it cost. */
export function endDeal(state: GameState, held: DealHeld, profit: number): GameState {
  const { deals } = state
  const { name, kind, paid } = held
  return {
    ...state,
    deals: {
      ...deals,
      held: deals.held.filter(({ id }) => id !== held.id),
      results: [{ tick: state.tick, name, kind, paid, profit }, ...deals.results].slice(0, DEAL_RESULTS),
      done: deals.done + 1,
      earned: deals.earned + profit,
    },
  }
}

const addHeld = (state: GameState, held: Omit<DealHeld, 'id' | 'boughtTick'>): GameState => ({
  ...state,
  deals: {
    ...state.deals,
    nextId: state.deals.nextId + 1,
    held: [...state.deals.held, { ...held, id: state.deals.nextId, boughtTick: state.tick }],
  },
})

type Terms = Pick<Offer, 'name' | 'sellerId' | 'discount'>

/** Buys many shares from one seller, outside the stock market. So the price does not move, and there is no fee. */
export function buyBlock(state: GameState, dealmaker: StaffMember, def: StockDefinition, shares: number, { name, sellerId, discount }: Terms, isLucky: boolean): GameState {
  const account = getAccount(state, FIRM_ID)
  const price = state.assets[def.id]?.price ?? 0
  const paid = shares * price * (1 - discount)
  if (!account || !(paid > 0) || paid > account.cash) return state
  const before = account.holdings[def.id] ?? { shares: 0, costBasis: 0 }
  const bought = setAccount(state, {
    ...account,
    cash: account.cash - paid,
    holdings: { ...account.holdings, [def.id]: { shares: before.shares + shares, costBasis: before.costBasis + paid } },
  })
  const next = addHeld(giveShares(bought, dealmaker, def.id, shares, paid), {
    kind: 'block',
    subjectId: def.id,
    staffId: dealmaker.id,
    paid,
    untilTick: state.tick + getKeepDays() * TICKS_PER_DAY,
    name,
    sellerId,
    discount,
    ...(isLucky && { isLucky }),
  })
  return logTrade(next, dealmaker, { assetId: def.id, actionType: 'buy', shares, total: paid, reason: DEAL, profit: null, parts: [] })
}

/** From now on the dealmaker looks after shares that the firm has. */
function giveShares(state: GameState, { id: traderId }: StaffMember, assetId: string, shares: number, costBasis: number): GameState {
  const position: DeskPosition = { traderId, accountId: FIRM_ID, assetId, shares, costBasis, costs: 0, openedTick: state.tick, research: null }
  return { ...state, desk: { ...state.desk, positions: [...state.desk.positions, position] } }
}

/** Sells shares from a deal at the usual price. */
export function sellBlock(state: GameState, dealmaker: StaffMember, position: DeskPosition, reason: string): GameState {
  const next = closePosition(state, dealmaker, position, reason)
  const held = state.deals.held.find((deal) => !isStake(deal) && deal.subjectId === position.assetId && deal.staffId === dealmaker.id)
  if (next === state || !held) return next
  const cash = (at: GameState) => getAccount(at, FIRM_ID)?.cash ?? 0
  return endDeal(next, held, cash(next) - cash(state) - position.costBasis)
}

/** Buys a part of a company that has no stock. `asked` is what all of it costs before the discount. */
export function buyEarly(state: GameState, dealmaker: StaffMember, companyId: string, asked: number, money: number, { name, sellerId, discount }: Terms): GameState {
  const account = getAccount(state, FIRM_ID)
  if (!account || !(money > 0) || money > account.cash || !(asked > 0)) return state
  const stake: Stake = {
    companyId,
    name,
    accountId: FIRM_ID,
    share: money / (asked * (1 - discount)),
    paid: money,
    boughtTick: state.tick,
    foundBy: dealmaker.name,
    history: [],
  }
  const paid = setAccount(state, { ...account, cash: account.cash - money })
  return addHeld({ ...paid, stakes: [...paid.stakes, stake] }, {
    kind: 'early',
    subjectId: companyId,
    staffId: dealmaker.id,
    paid: money,
    untilTick: state.tick + EARLY_KEEP_DAYS * TICKS_PER_DAY,
    name,
    sellerId,
    discount,
  })
}

/** The stake of an early deal was sold, or is worth nothing any more. */
export function endEarly(state: GameState, held: DealHeld, received: number): GameState {
  const profit = received - held.paid
  return noteResult(endDeal(state, held, profit), held.staffId, profit > 0, profit)
}

/** The company went public, so its shares are now a deal like any other. */
export function goOnAsShares(state: GameState, held: DealHeld, dealmaker: StaffMember): GameState {
  const account = getAccount(state, FIRM_ID)
  const free = account && getFreeHolding(state, account, held.subjectId)
  if (!free) return endEarly(state, held, 0)
  const next = giveShares(state, dealmaker, held.subjectId, free.shares, free.costBasis)
  const deal: DealHeld = { ...held, isListed: true, untilTick: state.tick + getKeepDays() * TICKS_PER_DAY }
  return { ...next, deals: { ...next.deals, held: next.deals.held.map((other) => (other.id === held.id ? deal : other)) } }
}
