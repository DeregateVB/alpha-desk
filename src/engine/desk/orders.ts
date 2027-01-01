import { DESK_LOG_LENGTH } from '../../data/config'
import type {
  AccountId,
  AssetId,
  Contribution,
  ContributionKind,
  DeskPosition,
  DeskState,
  DeskTrade,
  GameState,
  HelpEffect,
  StaffMember,
  TradeThought,
} from '../../types/game'
import { FIRM_ID, getAccount, isClientAccount, setAccount } from '../accounts'
import { getDeskLeader, getLeadersShare } from '../backing'
import { buyAsset, sellLot } from '../actions'
import { getEngineer } from '../engineering'
import { noteContribution } from '../influence'
import { getContactGain } from '../knowledge'
import { noteMemory } from '../memories'
import { reviewTrade } from '../mistakes'
import { getModifiers } from '../modifiers'
import { getCriticalGain, rollMoment } from '../moments'
import { getSurprise } from '../moves'
import { getSelfKnowledge } from '../opinions'
import { getContractWorth } from '../options'
import { noteSale } from '../secondThoughts'
import { SIGNALS } from '../signals'
import { noteRun } from '../situations'
import { noteCall, noteMoney, notePart } from '../staffReports'
import {
  DEAL,
  DEAL_OVER,
  DELISTED,
  ESCAPED,
  EXPIRED,
  getDirection,
  getProgramShare,
  getSlip,
  HUNCH,
  HYPE,
  LEFTOVER,
  LET_GO,
  PAYOUT,
  priceOf,
  REASSIGNED,
  RULE,
  RUMOUR,
  SPENT,
  SQUEEZED,
  STOPPED,
  SWAPPED,
} from './trader'
import type { Order } from './trader'

/** Carries out what somebody decided, and writes down how it went. */

export function getReasonLabel({ reason, actionType, option }: DeskTrade): string {
  if (reason === HUNCH) return 'A hunch'
  if (reason === HYPE) return getDirection(actionType, option) === 'buy' ? 'Chasing a rise' : 'Panic after a fall'
  if (reason === RUMOUR) return 'Believed a rumour'
  if (reason === SPENT) return 'Little left to gain'
  if (reason === REASSIGNED) return 'No longer covers it'
  if (reason === DELISTED) return 'Left the stock market'
  if (reason === PAYOUT) return 'Investors want their money'
  if (reason === STOPPED) return 'Stopped by the risk officer'
  if (reason === LEFTOVER) return 'Nobody looked after it'
  if (reason === SWAPPED) return 'Found something better'
  if (reason === LET_GO) return 'Did not want to hold on'
  if (reason === DEAL) return 'A deal below the price'
  if (reason === DEAL_OVER) return 'The promised time was over'
  if (reason === ESCAPED) return 'Got out just in time'
  if (reason === EXPIRED) return 'Its time was up'
  if (reason === SQUEEZED) return 'Getting out before a squeeze'
  if (reason === RULE) return 'A rule of the house'
  const signal = SIGNALS.find(({ id }) => id === reason)
  return (getDirection(actionType, option) === 'buy' ? signal?.buyReason : signal?.sellReason) ?? ''
}

export function getOrderAmount(state: GameState, order: Order): number {
  switch (order.kind) {
    case 'buy':
      return order.shares * priceOf(state, order.def.id)
    case 'sell':
      return order.position.shares * priceOf(state, order.position.assetId)
    case 'open':
      return order.premium
    case 'close':
      return getContractWorth(state, order.contract)
  }
}

/** Buying and selling shares. Calls and puts are carried out by `optionOrders.ts`. */
export type ShareOrder = Extract<Order, { kind: 'buy' | 'sell' }>

/** `help` is what an analyst did to this choice. */
export function placeOrder(
  state: GameState,
  trader: StaffMember,
  { order, reason }: { order: ShareOrder; reason: string },
  help: HelpEffect | null = null,
  thought?: TradeThought,
): GameState {
  const research = order.research && help ? { ...order.research, effect: help } : null
  return order.kind === 'buy'
    ? openPosition(state, trader, { ...order, research }, reason, thought)
    : closePosition(state, trader, order.position, reason, research, thought)
}

/** What an analyst did for a trade. Nobody if they have left. */
function getParts(
  state: GameState,
  kind: ContributionKind,
  research: DeskPosition['research'],
  money: number | null,
): Contribution[] {
  const analyst = state.staff.find(({ id }) => id === research?.analystId)
  if (!analyst || !research) return []
  const { id: personId, name: personName } = analyst
  return [{ kind, personId, personName, effect: research.effect ?? null, money }]
}

/** Takes what a clumsy order costs. Traders do not see it coming, only a risk officer does. */
function paySlip(
  state: GameState,
  trader: StaffMember,
  accountId: AccountId,
  amount: number,
): GameState {
  const account = getAccount(state, accountId)
  if (!account) return state
  const slip = Math.min(Math.max(0, account.cash), getSlip(trader, amount, getModifiers(state)))
  return slip > 0 ? setAccount(state, { ...account, cash: account.cash - slip }) : state
}

/** Now and then an experienced trader sells a winner at just the right moment. */
function tryCriticalTrade(
  state: GameState,
  traderId: string,
  accountId: AccountId,
  amount: number,
  isWinner: boolean,
): { state: GameState; critical: number } {
  if (!isWinner) return { state, critical: 0 }
  const { state: next, happens } = rollMoment(state, traderId, 'criticalTrade')
  const account = getAccount(next, accountId)
  if (!happens || !account) return { state: next, critical: 0 }
  const critical = getCriticalGain(amount)
  return { state: setAccount(next, { ...account, cash: account.cash + critical }), critical }
}

/** A contact in the industry took less for the shares that were just bought. */
function payBack(state: GameState, accountId: AccountId, assetId: string, amount: number): GameState {
  const account = getAccount(state, accountId)
  const holding = account?.holdings[assetId]
  if (!account || !holding) return state
  const costBasis = Math.max(0, holding.costBasis - amount)
  return setAccount(state, {
    ...account,
    cash: account.cash + amount,
    holdings: { ...account.holdings, [assetId]: { ...holding, costBasis } },
  })
}

/** More of the same trade. Why and when it was opened stays. */
const addTo = (own: DeskPosition, more: DeskPosition): DeskPosition => ({
  ...own,
  shares: own.shares + more.shares,
  costBasis: own.costBasis + more.costBasis,
  costs: own.costs + more.costs,
  ...(own.income || more.income ? { income: (own.income ?? 0) + (more.income ?? 0) } : {}),
})

function openPosition(
  state: GameState,
  trader: StaffMember,
  { def, shares, research, bar, isAway }: Extract<Order, { kind: 'buy' }>,
  reason: string,
  thought?: TradeThought,
): GameState {
  const { accountId } = trader
  const result = buyAsset(state, def.id, shares, accountId)
  if (!result.ok) return state
  const amount = shares * priceOf(state, def.id)
  const paid = paySlip(result.state, trader, accountId, amount)
  const contact = getContactGain(state, trader, def, amount)
  const bought = contact > 0 ? payBack(paid, accountId, def.id, contact) : paid
  const before = getAccount(state, accountId)?.cash ?? 0
  const total = before - (getAccount(bought, accountId)?.cash ?? 0)
  const position: DeskPosition = {
    traderId: trader.id,
    accountId,
    assetId: def.id,
    shares,
    costBasis: total,
    // Without what a contact took off, which is a result and no saved cost.
    costs: total + contact - amount,
    openedTick: state.tick,
    research,
    ...(bar !== undefined && { bar }),
    ...(isAway && { isAway }),
    ...(state.mandate && accountId === FIRM_ID && { mandate: state.mandate }),
    ...(thought && { thought }),
  }
  const own = bought.desk.positions.find((p) => p.traderId === trader.id && p.accountId === accountId && p.assetId === def.id)
  const positions = own ? bought.desk.positions.map((p) => (p === own ? addTo(own, position) : p)) : [...bought.desk.positions, position]
  const next = { ...bought, desk: { ...bought.desk, positions } }
  return logTrade(next, trader, { assetId: def.id, actionType: 'buy', shares, total, reason, profit: null, parts: getParts(state, 'pick', research, null), ...(contact > 0 && { contact }), ...(thought && { thought }) })
}

export function closePosition(
  state: GameState,
  trader: StaffMember,
  position: DeskPosition,
  reason: string,
  /** Who helped to see that it was time to sell. */
  timing: DeskPosition['research'] = null,
  thought?: TradeThought,
): GameState {
  // Not that of the trader, who may be on loan to a client.
  const { accountId, assetId, shares, costBasis } = position
  const result = sellLot(state, assetId, shares, costBasis, accountId)
  if (!result.ok) return state
  const amount = shares * priceOf(state, assetId)
  const { state: sold, critical } = tryCriticalTrade(
    paySlip(result.state, trader, accountId, amount),
    trader.id,
    accountId,
    amount,
    reason !== LEFTOVER && amount > costBasis,
  )
  const before = getAccount(state, accountId)?.cash ?? 0
  const total = (getAccount(sold, accountId)?.cash ?? 0) - before
  // Without the critical part, which is a result and no saved cost.
  const costs = position.costs + amount - (total - critical)
  // Shares that nobody looked after are no merit of whoever sells them.
  const gross = total - costBasis + costs
  const parts = [
    ...(reason === LEFTOVER ? [] : getResultParts(state, position, gross)),
    ...getParts(state, 'timing', timing, null),
  ]
  const credited = reason === LEFTOVER ? sold : creditResult(creditEngineer(state, creditLeader(state, sold, trader, position, gross - costs), trader, position, gross - costs), position, gross, costs)
  const next = noteParts(credited, position.traderId, parts)
  const closed = { ...next, desk: { ...next.desk, positions: next.desk.positions.filter((p) => p !== position), ...countForCharter(next.desk, position, gross - costs) } }
  const { state: reviewed, mistake } = reviewTrade(closed, position, total - costBasis, getSelfKnowledge(trader))
  return logTrade(
    // Shares that nobody looked after were never theirs.
    noteSale(reason === LEFTOVER ? reviewed : noteMemory(reviewed, position, total - costBasis), trader.id, assetId),
    trader,
    { assetId, actionType: 'sell', shares, total, reason, profit: total - costBasis, parts, ...(critical > 0 && { critical }), ...(thought && { thought }), ...(mistake && { mistake }), ...getEnding(state, position, gross, costs) },
  )
}

/** Keeps book of what was bought under a charter. Parts that a rule sells count like whole trades. */
function countForCharter({ charterResults }: DeskState, { mandate }: DeskPosition, net: number): Pick<DeskState, 'charterResults'> {
  if (!mandate) return {}
  const { trades, net: before } = charterResults?.[mandate] ?? { trades: 0, net: 0 }
  return { charterResults: { ...charterResults, [mandate]: { trades: trades + 1, net: before + net } } }
}

/** What is worth knowing about a whole trade once it is over. */
function getEnding(state: GameState, { assetId, thought, openedTick, income }: DeskPosition, gross: number, costs: number) {
  const cause = getSurprise(state, assetId, Math.sign(gross))
  return { costs, ...(income && { income }), ...(cause && { cause }), ...(thought && { opened: { ...thought, tick: openedTick } }) }
}

/** Closes a trade, or a part of it, because of a rule. The trader carries it out. */
export function closeByRule(state: GameState, position: DeskPosition, shares: number): GameState {
  const trader = state.staff.find(({ id }) => id === position.traderId)
  if (!trader || !state.desk.positions.includes(position)) return state
  const share = Math.min(1, shares / position.shares)
  if (share >= 1) return closePosition(state, trader, position, RULE)
  const take = (part: number): DeskPosition => ({
    ...position,
    shares: position.shares * part,
    costBasis: position.costBasis * part,
    costs: position.costs * part,
    ...(position.income && { income: position.income * part }),
  })
  const [sold, kept] = [take(share), take(1 - share)]
  const positions = state.desk.positions.flatMap((p) => (p === position ? [sold, kept] : p))
  const split = { ...state, desk: { ...state.desk, positions } }
  const next = closePosition(split, trader, sold, RULE)
  // Without a sale the trade stays in one piece.
  return next === split ? state : next
}

/** Shares turn into shares of another company. Nothing was sold, so the trade goes on. */
export function swapPositions(
  state: GameState,
  goneId: AssetId,
  { assetId, ratio }: { assetId: AssetId; ratio: number },
): GameState {
  const positions: DeskPosition[] = []
  for (const position of state.desk.positions) {
    const moved =
      position.assetId === goneId
        ? {
            ...position,
            assetId,
            shares: position.shares * ratio,
            // Their plan was about the old stock, so its price has to fit the new shares.
            ...(position.thought && { thought: { ...position.thought, price: position.thought.price / ratio } }),
          }
        : position
    const index = positions.findIndex(
      (p) => p.assetId === assetId && p.traderId === moved.traderId && p.accountId === moved.accountId,
    )
    const own = positions[index]
    if (moved.assetId !== assetId || !own) positions.push(moved)
    else {
      positions[index] = {
        ...own,
        shares: own.shares + moved.shares,
        costBasis: own.costBasis + moved.costBasis,
        costs: own.costs + moved.costs,
        ...(own.income || moved.income ? { income: (own.income ?? 0) + (moved.income ?? 0) } : {}),
      }
    }
  }
  return { ...state, desk: { ...state.desk, positions } }
}

/**
 * Closes every position in a stock that leaves the market. Only the desk's side of
 * it: the account settles the shares themselves, whoever looked after them.
 */
export function settlePositions(
  state: GameState,
  assetId: string,
  getPayout: (accountId: AccountId) => number,
): GameState {
  let next = state
  for (const position of state.desk.positions) {
    if (position.assetId !== assetId) continue
    const { traderId, accountId, shares, costBasis, costs } = position
    next = { ...next, desk: { ...next.desk, positions: next.desk.positions.filter((p) => p !== position) } }
    const total = shares * getPayout(accountId)
    const gross = total - costBasis + costs
    const parts = getResultParts(state, position, gross)
    next = noteParts(creditResult(next, position, gross, costs), traderId, parts)
    const trader = state.staff.find(({ id }) => id === traderId)
    if (!trader) continue
    const { state: reviewed, mistake } = reviewTrade(next, position, total - costBasis, getSelfKnowledge(trader))
    next = logTrade(noteMemory(reviewed, position, total - costBasis), trader, {
      assetId,
      actionType: 'sell',
      shares,
      total,
      reason: DELISTED,
      profit: total - costBasis,
      parts,
      ...(mistake && { mistake }),
      ...getEnding(state, position, gross, costs),
    })
  }
  return next
}

/** The analyst's part in a closed trade. */
const getResultParts = (state: GameState, { research }: Pick<DeskPosition, 'research'>, gross: number): Contribution[] =>
  getParts(state, 'pick', research, gross * (research?.share ?? 0))

const noteParts = (state: GameState, traderId: string, parts: readonly Contribution[]): GameState =>
  parts.reduce((next, part) => noteContribution(next, traderId, part), state)

/** What the desk leader had to do with it: the part of the money that the trader has because of them. */
function creditLeader(before: GameState, state: GameState, trader: StaffMember, { accountId, assetId }: ClosedTrade, net: number): GameState {
  const leader = isClientAccount(accountId) ? undefined : getDeskLeader(before, accountId)
  const share = leader ? getLeadersShare(before, trader) : 0
  return leader && share !== 0 ? notePart(state, leader.id, assetId, net * share) : state
}

/** What the engineer had to do with it. What being faster brought is an estimate (`SPEED_GAIN`). */
function creditEngineer(before: GameState, state: GameState, trader: StaffMember, { accountId }: ClosedTrade, net: number): GameState {
  const engineer = accountId === FIRM_ID ? getEngineer(before) : undefined
  const share = engineer ? getProgramShare(before, trader) : 0
  return engineer && share > 0 ? noteMoney(state, engineer.id, net * share) : state
}

/** Whoever had a part in a closed call or put gets it, by the same rules as for shares. */
export function creditTrade(before: GameState, state: GameState, trader: StaffMember, trade: ClosedTrade, gross: number, costs: number): { state: GameState; parts: Contribution[] } {
  const parts = getResultParts(before, trade, gross)
  const net = gross - costs
  const credited = creditResult(creditEngineer(before, creditLeader(before, state, trader, trade, net), trader, trade, net), trade, gross, costs)
  return { state: noteParts(credited, trader.id, parts), parts }
}

type ClosedTrade = Pick<DeskPosition, 'traderId' | 'accountId' | 'assetId' | 'research' | 'income'>

/**
 * Splits a closed trade between the trader and the analyst who helped. With a client's
 * money only the trade itself counts, because its result is not the firm's.
 */
function creditResult(
  state: GameState,
  { traderId, accountId, assetId, research, income = 0 }: ClosedTrade,
  gross: number,
  costs: number,
): GameState {
  const firmShare = isClientAccount(accountId) ? 0 : 1
  // An analyst who has left leaves the whole result to the trader.
  const analystId = state.staff.find((m) => m.id === research?.analystId)?.id
  const helped = analystId ? gross * (research?.share ?? 0) : 0
  const noted = firmShare === 0 ? state : noteCall(state, traderId, assetId, gross - helped - costs)
  return {
    ...(analystId ? noteCall(noted, analystId, assetId, helped) : noted),
    staff: state.staff.map((member) => {
      const { id, record } = member
      if (id === analystId) {
        return { ...member, record: { ...record, grossAlpha: record.grossAlpha + helped } }
      }
      if (id !== traderId) return member
      return {
        ...member,
        record: {
          ...record,
          grossAlpha: record.grossAlpha + firmShare * (gross - helped),
          tradingCosts: record.tradingCosts + firmShare * costs,
          closedTrades: record.closedTrades + 1,
          goodTrades: record.goodTrades + (gross + income > costs ? 1 : 0),
        },
      }
    }),
  }
}

export function logTrade(
  state: GameState,
  trader: StaffMember,
  trade: Omit<DeskTrade, 'tick' | 'traderId' | 'traderName'>,
): GameState {
  const entry = { tick: state.tick, traderId: trader.id, traderName: trader.name, ...trade }
  return {
    ...state,
    desk: { ...noteRun(state.desk, trader.id, state.tick, trade.profit), trades: [entry, ...state.desk.trades].slice(0, DESK_LOG_LENGTH) },
  }
}
