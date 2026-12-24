import {
  COMEBACK_LOSS,
  DESK_HURDLE,
  DESK_HYPE_SCALE,
  DESK_JUDGMENT_SCALE,
  DESK_LOG_LENGTH,
  MAX_SKILL,
  MIN_DESK_ORDER,
  MIN_SKILL,
  RESEARCH_MAX_BOOST,
  SWAP_FREE_SHARE,
  SWAP_TRUST,
  TICKS_PER_DAY,
} from '../data/config'
import { ORDER_SLIP, POSITION_SHARE } from '../data/skillCurves'
import { TRADER_STYLES, type TraderStyle } from '../data/traderStyles'
import type {
  AccountId,
  AccountState,
  AssetDefinition,
  Contribution,
  ContributionKind,
  DeskPosition,
  DeskTrade,
  GameModifiers,
  GameState,
  HelpEffect,
  StaffMember,
  TradeThought,
} from '../types/game'
import { FIRM_ID, getAccount, isClientAccount, setAccount } from './accounts'
import { buyAsset, sellLot } from './actions'
import { isTradedBy } from './automationRule'
import { getChain } from './chains'
import { readCurve } from './curve'
import { decide, type Decision, type Option, type Reason } from './decision'
import { getOwed } from './fund'
import { getHandledMoney } from './handledMoney'
import { noteContribution } from './influence'
import { endLook, getLook, getSuddenMove, isWatchingNews, startLook } from './looks'
import { getContactGain, getFieldBonus } from './knowledge'
import { getMarket, type Market } from './listings'
import { getModifiers } from './modifiers'
import { getCriticalGain, rollMoment } from './moments'
import { getSurprise } from './moves'
import { getNature, getPersonModifiers } from './person'
import { getFreeHolding, getPositions } from './positions'
import { findAvoided, findCaused, getDecidingPerks, noteProof, withoutPerk, type Outcome } from './proof'
import { reviewTrade } from './mistakes'
import { getMainClue, getOpinion, getSelfKnowledge, getSize } from './opinions'
import { noteCall } from './staffReports'
import { getInvestable } from './reserve'
import { checkOrder, findStop, getRoomReader, isStopped, reviewStops } from './riskOffice'
import { CHAINS, getHype, getOutlooks, getRumour, SIGNALS, type Outlook } from './signals'
import { capChance } from './stacking'
import { getSeatResearch } from './seating'
import { covers, getEffectiveness, getOutput, isWorking } from './staffMember'
import { getAvailableShares, getFloat } from './supply'
import { getRoundTripCosts, getSharesFor, quoteSell } from './trading'
import { getWatchlist } from './watchlist'
import { canDo } from './staffTasks'
import type { Opinion, Trap } from './thinking'

/**
 * The trading desk. A trader looks at everything they could do, picks what looks best,
 * studies it for a while, and then does it or not. Only big news, a rule of the house, the
 * risk officer and investors who leave cannot wait. The steps are kept apart so that each
 * can change alone:
 *
 *   signals.ts       what is true about each asset
 *   opinions.ts      what a trader makes of it
 *   ORDER_SOURCES    what a trader could do about it
 *   decision.ts      which of it they pick, given their skill
 *   looks.ts         how long they study it before they decide
 *   placeOrder       carries it out with the same actions as the player
 */

type Order =
  | { kind: 'buy'; def: AssetDefinition; shares: number; research: DeskPosition['research'] }
  | { kind: 'sell'; position: DeskPosition; research?: DeskPosition['research'] }

interface OrderPlan {
  order: Order
  reason: string
}

/** Everything a trader knows when they look for something to do. */
interface TraderView {
  trader: StaffMember
  account: AccountState
  state: GameState
  mods: GameModifiers
  positions: readonly DeskPosition[]
  budget: TraderBudget
  getOutlook: (def: AssetDefinition) => Outlook
  /** What looks like a chance or a danger on an asset, but is not. */
  getTraps: (def: AssetDefinition) => Trap[]
  /** Their skill on one asset, with the help of the best analyst who covers it. */
  getInsight: (def: AssetDefinition) => Insight
  /** They have taken their time for it, and do not only look around. */
  isStudied: boolean
}

interface Insight {
  skill: number
  /** Without the analyst. */
  alone: number
  research: DeskPosition['research']
}

/** What a trader could do now, with the real worth of each. Doing nothing is worth 0. */
type OrderSource = (view: TraderView) => Option<OrderPlan>[]

/** Reasons that are not a signal. */
const HUNCH = 'hunch'
export const HYPE = 'hype'
export const RUMOUR = 'rumour'
const SPENT = 'spent'
const REASSIGNED = 'reassigned'
const DELISTED = 'delisted'
const PAYOUT = 'payout'
const STOPPED = 'stopped'
const LEFTOVER = 'leftover'
const RULE = 'rule'
const SWAPPED = 'swapped'

/** What they think of an asset, with help and without. */
function formOpinion(view: TraderView, def: AssetDefinition) {
  const { state, trader, isStudied } = view
  const insight = view.getInsight(def)
  const traps = view.getTraps(def)
  const outlook = view.getOutlook(def)
  const thinkWith = (skill: number) => getOpinion(state, trader, def, outlook, traps, skill, isStudied)
  const opinion = thinkWith(insight.skill)
  return { insight, outlook, opinion, alone: insight.skill > insight.alone ? thinkWith(insight.alone) : opinion }
}

/** What spoke most for an order in their eyes. */
function getOwnReason(view: TraderView, def: AssetDefinition, opinion: Opinion, sign: number, otherwise: string): string {
  const clue = getMainClue(opinion, sign)
  const isFooled = opinion.tempted * sign > Math.max(0, (clue ? (opinion.read[clue] ?? 0) : 0) * sign)
  return isFooled ? getTrapReason(view.getTraps(def)) : (clue ?? otherwise)
}

const priceOf = (state: GameState, assetId: string): number => state.assets[assetId]?.price ?? 0

export interface TraderBudget {
  /** Value of their open positions. */
  invested: number
  /** Most they may have invested now. */
  limit: number
  /** Most that they handle well, however large the account is. */
  handles: number
  /** What the player lets them invest. They stop at `handles`, unless they may stretch. */
  allowed: number
  /** How much of their skill is left if they invest all that is allowed. Below 1 if it is too much. */
  focus: number
}

export function getTraderBudget(state: GameState, trader: StaffMember): TraderBudget {
  const handles = getHandledMoney(trader)
  const invested = getPositions(state, trader).reduce(
    (sum, { assetId, shares }) => sum + shares * priceOf(state, assetId),
    0,
  )
  // Of free cash and their own positions, so that several traders share what is there
  // and none of them can use up the last dollar.
  const account = getAccount(state, trader.accountId)
  const cash = account ? getInvestable(state, account).cash : 0
  const allowed = trader.mandate.budgetShare * (cash + invested)
  return {
    invested,
    limit: trader.mandate.stretch ? allowed : Math.min(handles, allowed),
    handles,
    allowed,
    focus: allowed > handles ? handles / allowed : 1,
  }
}

/** Someone with more money than they handle well does everything worse, buying and selling. */
export function strain(trader: StaffMember, { focus }: TraderBudget): StaffMember {
  if (!trader.mandate.stretch || focus >= 1) return trader
  const skills = Object.entries(trader.skills).map(([id, skill]) => [id, Math.max(MIN_SKILL, skill * focus)])
  return { ...trader, skills: Object.fromEntries(skills) }
}

/** How much money of an account its traders can handle well. */
export const getDeskCapacity = (state: GameState, accountId: AccountId): number =>
  state.staff
    .filter((member) => canDo(member, 'trade') && member.accountId === accountId)
    .reduce((sum, trader) => sum + getHandledMoney(trader), 0)

/** The largest part of the budget that goes into one of so many assets. */
export function getPositionShare(trader: StaffMember, assetCount: number): number {
  const riskControl = (trader.skills.riskControl ?? MIN_SKILL) * getOutput(trader)
  const share = readCurve(POSITION_SHARE, riskControl) * getPersonModifiers(trader).positionShareMult
  // Someone who covers a single asset can put everything into it.
  return Math.min(1, Math.max(share, 1 / assetCount))
}

/** How much of their budget they would put into something, if all of it was free. */
const getWantedMoney = ({ budget }: TraderView, opinion: Opinion, positionShare: number): number =>
  budget.limit * Math.min(1, positionShare * getSize(opinion))

/** Opens a position in anything the trader follows and does not hold yet. */
const findPurchases: OrderSource = (view) => {
  const { state, mods, trader, account, positions, budget } = view
  // Wages and investors who leave come before new shares.
  if (account.upkeep.unpaid > 0 || getOwed(state, account.id) > 0) return []
  const covered = getWatchlist(state, trader)
  const positionShare = getPositionShare(trader, covered.length)
  // What a clumsy order costs has to be there as well, or the last cash would buy without it.
  const cash = getInvestable(state, account).cash / (1 + getSlip(trader, 1))
  const free = Math.min(budget.limit - budget.invested, cash)
  if (free < MIN_DESK_ORDER) return []
  const getRoom = getRoomReader(state, account.id)

  return covered.flatMap((def) => {
    if (positions.some((position) => position.assetId === def.id)) return []
    if (isStopped(state, account.id, def.id)) return []
    const price = priceOf(state, def.id)
    const { insight, outlook, opinion, alone } = formOpinion(view, def)
    const wanted = getWantedMoney(view, opinion, positionShare)
    const allowed = Math.min(wanted, free, getRoom(def))
    if (allowed < MIN_DESK_ORDER) return []
    const shares = Math.floor(
      Math.min(getAvailableShares(state, def), getSharesFor(price, allowed, mods, getFloat(def))),
    )
    if (!Number.isFinite(shares) || shares < 1) return []
    const amount = shares * price
    const { fee, slippage } = getRoundTripCosts(amount, mods)
    const toWorth = (move: number) => amount * (move - DESK_HURDLE) - fee - slippage
    return {
      choice: {
        order: { kind: 'buy', def, shares, research: insight.research },
        reason: getOwnReason(view, def, opinion, 1, HUNCH),
      },
      value: toWorth(outlook.expected),
      belief: {
        estimate: toWorth(opinion.believed),
        tempted: amount * opinion.tempted,
        alone: toWorth(alone.believed),
      },
      scale: amount * DESK_JUDGMENT_SCALE,
      skill: insight.skill,
      alone: insight.alone,
    }
  })
}

/** What a trade has to beat: idle money, or a better idea that there is no money left for. */
interface Bar {
  /** What the trader thinks. */
  believed: number
  /** What is true. */
  expected: number
}

function getBar(view: TraderView): Bar {
  const { state, trader, account, budget, positions } = view
  const usual = { believed: DESK_HURDLE, expected: DESK_HURDLE }
  const free = Math.min(budget.limit - budget.invested, getInvestable(state, account).cash)
  if (free > budget.limit * SWAP_FREE_SHARE) return usual
  const best = getWatchlist(state, trader).reduce((most, def) => {
    if (positions.some(({ assetId }) => assetId === def.id) || isStopped(state, account.id, def.id)) return most
    const { believed } = formOpinion(view, def).opinion
    return believed > most.believed ? { believed, expected: view.getOutlook(def).expected } : most
  }, usual)
  // Only a part of it, because the better idea may be gone by then.
  const raise = (move: number) => DESK_HURDLE + SWAP_TRUST * (move - DESK_HURDLE)
  return { believed: raise(best.believed), expected: raise(best.expected) }
}

/** From 0 to 1: how much a trade has fallen, for people who take that to heart. */
const getLoss = ({ costBasis }: DeskPosition, amount: number): number =>
  costBasis > 0 ? Math.min(1, Math.max(0, 1 - amount / costBasis) / COMEBACK_LOSS) : 0

/** Closes a position that is no longer worth its money. */
const findSales: OrderSource = (view) => {
  const { state, mods, positions } = view
  if (positions.length === 0) return []
  const bar = getBar(view)
  return positions.flatMap((position) => {
    const def = getMarket(state).byId.get(position.assetId)
    if (!def) return []
    const amount = position.shares * priceOf(state, def.id)
    const { insight, outlook, opinion, alone } = formOpinion(view, def)
    const costs =
      amount - quoteSell(priceOf(state, def.id), position.shares, mods, getFloat(def)).total
    // They still like it, but like something else more.
    const isSwap = opinion.believed >= DESK_HURDLE
    return {
      choice: {
        order: { kind: 'sell', position, research: insight.research },
        reason: isSwap ? SWAPPED : getOwnReason(view, def, opinion, -1, SPENT),
      },
      value: amount * (bar.expected - outlook.expected) - costs,
      belief: {
        estimate: amount * (bar.believed - opinion.believed) - costs,
        tempted: -amount * opinion.tempted,
        alone: amount * (bar.believed - alone.believed) - costs,
      },
      leans: { hold: -1, comeback: -getLoss(position, amount) },
      scale: amount * DESK_JUDGMENT_SCALE,
      skill: insight.skill,
      alone: insight.alone,
    }
  })
}

/**
 * Sells shares of the firm that nobody looks after: those of people who left, reinvested
 * dividends, and what players of older versions bought themselves. What an automation rule
 * trades is left to the rule. It is nobody's focus, so everybody may do it.
 */
const findLeftovers: OrderSource = (view) => {
  const { state, account, trader } = view
  // Whoever is on loan or in the fund has other money to look after.
  if (account.id !== FIRM_ID) return []
  const leftovers = Object.keys(account.holdings).flatMap((assetId): DeskPosition[] => {
    const def = getMarket(state).byId.get(assetId)
    const free = getFreeHolding(state, account, assetId)
    if (!def || !free) return []
    if (free.shares * priceOf(state, assetId) < MIN_DESK_ORDER) return []
    if (state.automation.rules.some((rule) => isTradedBy(rule, account.id, def))) return []
    const { shares, costBasis } = free
    return [
      {
        traderId: trader.id,
        accountId: account.id,
        assetId,
        shares,
        costBasis,
        costs: 0,
        openedTick: state.tick,
        research: null,
      },
    ]
  })
  return findSales({ ...view, positions: leftovers }).map((option) => ({
    ...option,
    choice: { ...option.choice, reason: LEFTOVER },
  }))
}

/** Short selling, hedging or adding to a position would each be one more entry. */
const ORDER_SOURCES: readonly OrderSource[] = [findPurchases, findSales, findLeftovers]

export function getReasonLabel({ reason, actionType }: DeskTrade): string {
  if (reason === HUNCH) return 'A hunch'
  if (reason === HYPE) return actionType === 'buy' ? 'Chasing a rise' : 'Panic after a fall'
  if (reason === RUMOUR) return 'Believed a rumour'
  if (reason === SPENT) return 'Little left to gain'
  if (reason === REASSIGNED) return 'No longer covers it'
  if (reason === DELISTED) return 'Left the stock market'
  if (reason === PAYOUT) return 'Investors want their money'
  if (reason === STOPPED) return 'Stopped by the risk officer'
  if (reason === LEFTOVER) return 'Nobody looked after it'
  if (reason === SWAPPED) return 'Found something better'
  if (reason === RULE) return 'A rule of the house'
  const signal = SIGNALS.find(({ id }) => id === reason)
  return (actionType === 'buy' ? signal?.buyReason : signal?.sellReason) ?? ''
}

/** Shares of a trader's new assignment come first, so the old ones have to go. */
function findReassigned(
  trader: StaffMember,
  positions: readonly DeskPosition[],
  { byId }: Market,
): OrderPlan | null {
  const position = positions.find(({ assetId }) => {
    const def = byId.get(assetId)
    return def && !covers(trader.assignment, def)
  })
  return position ? { order: { kind: 'sell', position }, reason: REASSIGNED } : null
}

/** The account owes more than its cash, so something has to go. The trader picks what. */
const mustRaiseCash = (state: GameState, account: AccountState): boolean =>
  getOwed(state, account.id) > account.cash

function findPayoutSales(view: TraderView): Option<OrderPlan>[] {
  // The same for all of them, so that keeping everything is never the best choice.
  const pressure = view.positions.reduce(
    (sum, { assetId, shares }) => sum + shares * priceOf(view.state, assetId),
    0,
  )
  return findSales(view).map(({ choice, value, ...rest }) => ({
    ...rest,
    choice: { ...choice, reason: PAYOUT },
    value: value + pressure,
  }))
}

export const getResearchStrength = (
  state: GameState,
  analyst: StaffMember,
  field: string,
  ahead = 0,
): number =>
  capChance(
    (getEffectiveness(analyst) + getFieldBonus(state, analyst, field, ahead).skill) *
      getPersonModifiers(analyst).researchMult,
  )

/** An analyst closes part of the gap between the trader and top skill. */
export function getInsightReader(state: GameState, trader: StaffMember): TraderView['getInsight'] {
  const usual = getEffectiveness(trader)
  const toSkill = (value: number) => Math.min(MAX_SKILL, Math.max(MIN_SKILL, value * MAX_SKILL))
  const analysts = state.staff.filter(
    (m) => canDo(m, 'advise') && m.accountId === trader.accountId && isWorking(m),
  )
  return (def) => {
    const own = usual + getFieldBonus(state, trader, def.sector).skill
    const [best] = analysts
      .filter(({ assignment }) => covers(assignment, def))
      .map((member) => ({
        member,
        // After the limit, or a great analyst would be no better beside someone.
        strength: getResearchStrength(state, member, def.sector) * getSeatResearch(state, member.id, trader.id),
      }))
      .sort((a, b) => b.strength - a.strength)
    const help = best ? Math.max(0, 1 - own) * RESEARCH_MAX_BOOST * best.strength : 0
    const total = own + help
    return {
      skill: toSkill(total),
      alone: toSkill(own),
      research: best && help > 0 ? { analystId: best.member.id, share: help / total } : null,
    }
  }
}

/** Whatever wrongly seems to move a price. Another trap is one more entry here. */
function getTrapReader(state: GameState, accountId: AccountId): TraderView['getTraps'] {
  const readRumour = getRumour(state, accountId)
  return (def) => [
    { id: HYPE, value: DESK_HYPE_SCALE * getHype(state, def) },
    { id: RUMOUR, value: readRumour(def) },
  ]
}

/** The largest one gives the reason. */
const getTrapReason = (traps: readonly Trap[]): string =>
  traps.reduce((most, trap) => (Math.abs(trap.value) > Math.abs(most.value) ? trap : most)).id

/** Trades once per market day. Other ticks change nothing. */
export function runDesk(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  state = reviewStops(state)
  // Even someone at rest answers when investors want their money back.
  const traders = state.staff.filter((m) => {
    const account = getAccount(state, m.accountId)
    return canDo(m, 'trade') && (isWorking(m) || (account && mustRaiseCash(state, account)))
  })
  if (traders.length === 0) return state
  // The actions price orders with fresh modifiers, so the plans do too.
  const mods = getModifiers(state)
  // Colleagues in the same account know the same.
  const outlooks = new Map(
    [...new Set(traders.map(({ accountId }) => accountId))].map((accountId) => [
      accountId,
      getOutlooks(state, mods, SIGNALS, accountId),
    ]),
  )
  // Risk officers go first, so that a trader cannot sell and buy around them.
  for (const [accountId, getOutlook] of outlooks) state = runRiskOfficer(state, accountId, mods, getOutlook)
  return traders.reduce((next, trader) => {
    const getOutlook = outlooks.get(trader.accountId)
    if (!getOutlook) return next
    return runTrader(next, trader, mods, getOutlook)
  }, state)
}

/** The risk officer of an account may close one position at a time, whoever looks after it. */
function runRiskOfficer(
  state: GameState,
  accountId: AccountId,
  mods: GameModifiers,
  getOutlook: TraderView['getOutlook'],
): GameState {
  const { state: next, position } = findStop(state, accountId, mods, getOutlook)
  const trader = next.staff.find(({ id }) => id === position?.traderId)
  return position && trader ? closePosition(next, trader, position, STOPPED) : next
}

/** What they had in mind when they chose this. */
function getThought(view: TraderView, plan: OrderPlan, reason: Reason): TradeThought | undefined {
  const { assetId, action } = getSubject(plan)
  const def = getMarket(view.state).byId.get(assetId)
  if (!def) return undefined
  const nature = reason !== 'worth' && reason !== 'temptation' && { nature: reason }
  return { ...writeDown(view, def, action), ...nature }
}

function writeDown(view: TraderView, def: AssetDefinition, action: 'buy' | 'sell'): TradeThought {
  const { outlook, opinion } = formOpinion(view, def)
  const { believed, tempted, read, knows, sure } = opinion
  // Whoever sells is fooled by a fall, and whoever buys by a rise.
  const isFooled = action === 'buy' ? tempted > 0 : tempted < 0
  const chain = def.kind === 'stock' && read[CHAINS] ? getChain(view.state, def) : null
  return {
    price: priceOf(view.state, def.id),
    signals: Object.fromEntries(Object.entries(outlook.parts).filter(([, move]) => move !== 0)),
    expected: outlook.expected,
    believed,
    tempted,
    trap: isFooled ? getTrapReason(view.getTraps(def)) : null,
    read,
    knows,
    sure,
    ...(chain && { chain }),
  }
}

/** What each trader of an account thinks of an asset once they take their time for it. */
export function getThoughts(state: GameState, accountId: AccountId, def: AssetDefinition) {
  const account = getAccount(state, accountId)
  const traders = state.staff.filter((m) => canDo(m, 'trade') && m.accountId === accountId)
  if (!account || traders.length === 0) return []
  const mods = getModifiers(state)
  const getOutlook = getOutlooks(state, mods, SIGNALS, accountId)
  return traders.map((trader) => {
    const view = { ...createView(state, trader, account, mods, getOutlook), isStudied: true }
    const { opinion } = formOpinion(view, def)
    const share = getPositionShare(view.trader, getWatchlist(state, view.trader).length)
    return {
      trader,
      thought: writeDown(view, def, 'buy'),
      /** What they would like to put into it. 0 if it is not worth it to them. */
      wants: opinion.believed > DESK_HURDLE ? getWantedMoney(view, opinion, share) : 0,
    }
  })
}

const getSubject = ({ order }: OrderPlan): { assetId: string; action: 'buy' | 'sell' } =>
  order.kind === 'buy'
    ? { assetId: order.def.id, action: 'buy' }
    : { assetId: order.position.assetId, action: 'sell' }

function runTrader(
  state: GameState,
  trader: StaffMember,
  mods: GameModifiers,
  getOutlook: TraderView['getOutlook'],
): GameState {
  const account = getAccount(state, trader.accountId)
  if (!account) return state
  const mustSell = mustRaiseCash(state, account)
  // A colleague may have raised enough by now.
  if (!mustSell && !isWorking(trader)) return state
  const look = getLook(state, trader.id)
  const isStudying = look !== undefined && state.tick < look.untilTick
  const hearsNews = isWatchingNews(state, trader)
  if (!mustSell && isStudying && !hearsNews) return state

  const view = createView(state, trader, account, mods, getOutlook)
  if (mustSell) return choose(state, view, findPayoutSales, { isChecked: false }).state
  if (hearsNews) {
    const find: OrderSource = (seen) => findOrders(seen).filter((option) => isSudden(option, seen))
    const { state: next, isPlaced } = choose(state, view, find)
    if (isPlaced) return endLook(next, trader.id)
    if (isStudying) return next
    state = next
  }

  if (look?.subject) {
    // What spoke for it may be gone by now, or somebody else was faster.
    return endLook(choose(state, { ...view, isStudied: true }, findOnly(look.subject)).state, trader.id)
  }

  const { budget } = view
  const reassigned = findReassigned(trader, view.positions, getMarket(state))
  const { rngState, picked } = reassigned
    ? { rngState: state.rngState, picked: null }
    : decide(state.rngState, findOrders(view), getOwnSkill(view.trader), getNature(trader))
  const next = reassigned
    ? placeOrder(state, trader, reassigned)
    : noteSearch({ ...state, rngState }, state.rngState, view, picked)
  return startLook(
    next,
    trader,
    picked && getSubject(picked.choice),
    budget.limit > 0 ? budget.invested / budget.limit : 1,
    getOwnSkill(view.trader),
  )
}

function createView(
  state: GameState,
  member: StaffMember,
  account: AccountState,
  mods: GameModifiers,
  getOutlook: TraderView['getOutlook'],
): TraderView {
  const budget = getTraderBudget(state, member)
  const trader = strain(member, budget)
  return {
    trader,
    account,
    state,
    mods,
    positions: getPositions(state, trader),
    budget,
    getOutlook,
    getTraps: getTrapReader(state, trader.accountId),
    getInsight: getInsightReader(state, trader),
    isStudied: false,
  }
}

const findOrders: OrderSource = (view) => ORDER_SOURCES.flatMap((source) => source(view))

/** Nothing but this one thing, which they have studied. */
const findOnly =
  (wanted: ReturnType<typeof getSubject>): OrderSource =>
  (view) =>
    findOrders({ ...view, isStudied: true })
      .filter(({ choice }) => {
        const { assetId, action } = getSubject(choice)
        return assetId === wanted.assetId && action === wanted.action
      })
      .map((option) => ({ ...option, isKnown: true }))

/** Whether they would not want it if nothing had fooled them. */
function getOutcome({ state, getTraps }: TraderView, picked: Decision<OrderPlan>['picked']): Outcome | null {
  if (!picked) return null
  const subject = getSubject(picked.choice)
  const def = getMarket(state).byId.get(subject.assetId)
  const isFooled = def && picked.tempted > 0 && picked.estimate <= picked.tempted
  return { ...subject, trap: isFooled ? (getTrapReason(getTraps(def)) === RUMOUR ? 'rumour' : 'hype') : null }
}

/** The same choice with the same luck, but without what one perk makes them fall for or like. */
function decideWithout(rngState: number, view: TraderView, perkId: string, find: OrderSource) {
  const other = { ...view, trader: withoutPerk(view.trader, perkId) }
  return { ...decide(rngState, find(other), getOwnSkill(view.trader), getNature(other.trader)), other }
}

/** Notes what perks kept a trader from looking at. It only counts if they would have done it after a closer look. */
function noteSearch(
  state: GameState,
  /** The luck they had. */
  rngState: number,
  view: TraderView,
  picked: Decision<OrderPlan>['picked'],
): GameState {
  const real = getOutcome(view, picked)
  return getDecidingPerks(view.trader).reduce((next, perk) => {
    const first = decideWithout(rngState, view, perk.id, findOrders)
    const wanted = getOutcome(first.other, first.picked)
    if (!wanted || !findAvoided(perk, real, wanted)) return next
    const second = decideWithout(first.rngState, view, perk.id, findOnly(wanted))
    const without = getOutcome(second.other, second.picked)
    const id = findAvoided(perk, real, without)
    return id && without ? noteProof(next, view.trader.id, perk.id, id, without.assetId) : next
  }, state)
}

/** Notes what perks changed about a final decision. */
function noteDecision(
  state: GameState,
  rngState: number,
  view: TraderView,
  picked: Decision<OrderPlan>['picked'],
  find: OrderSource,
  isPlaced: boolean,
): GameState {
  const real = getOutcome(view, picked)
  return getDecidingPerks(view.trader).reduce((next, perk) => {
    const { picked: otherPick, other } = decideWithout(rngState, view, perk.id, find)
    const without = getOutcome(other, otherPick)
    const avoided = findAvoided(perk, real, without)
    if (avoided && without) next = noteProof(next, view.trader.id, perk.id, avoided, without.assetId)
    // Someone who was refused did nothing.
    const caused = isPlaced && real ? findCaused(perk, real, without) : null
    return caused && real ? noteProof(next, view.trader.id, perk.id, caused, real.assetId) : next
  }, state)
}

/** News is so big, and speaks so much for this order, that it cannot wait. */
function isSudden({ choice }: Option<OrderPlan>, { state, trader, getOutlook }: TraderView): boolean {
  const { assetId, action } = getSubject(choice)
  const def = getMarket(state).byId.get(assetId)
  const move = def ? getOutlook(def).sudden : 0
  return (action === 'buy' ? move : -move) > getSuddenMove(trader)
}

/** Lets a trader pick one of these orders and carries it out, unless the risk officer refuses. */
function choose(
  state: GameState,
  view: TraderView,
  find: OrderSource,
  { isChecked = true } = {},
): { state: GameState; isPlaced: boolean } {
  const options = find(view)
  if (options.length === 0) return { state, isPlaced: false }
  const { trader, account } = view
  const { rngState, picked } = decide(state.rngState, options, getOwnSkill(trader), getNature(trader))
  const next = { ...state, rngState }
  const note = (after: GameState, isPlaced: boolean) => ({
    state: noteDecision(after, state.rngState, view, picked, find, isPlaced),
    isPlaced,
  })
  if (!picked) return isChecked ? note(next, false) : { state: next, isPlaced: false }
  const plan = options.find(({ choice }) => choice === picked.choice)
  // Whoever has to raise cash has no choice, so there is nothing to explain.
  if (!plan || !isChecked) return { state: placeOrder(next, trader, picked.choice, picked.help), isPlaced: true }
  const amount = getOrderAmount(state, picked.choice.order)
  const { assetId, action } = getSubject(picked.choice)
  const { fee, slippage } = getRoundTripCosts(amount, view.mods)
  const check = checkOrder(next, account.id, plan.value - getSlip(trader, amount), amount, {
    assetId,
    side: action === 'buy' ? -1 : 1,
    // A sale only comes later, so nothing is saved by not doing it now.
    costs: action === 'buy' ? fee + slippage : 0,
  })
  if (check.isRefused) return note(check.state, false)
  return note(placeOrder(check.state, trader, picked.choice, picked.help, getThought(view, plan.choice, picked.reason)), true)
}

const getOrderAmount = (state: GameState, order: Order): number =>
  order.kind === 'buy'
    ? order.shares * priceOf(state, order.def.id)
    : order.position.shares * priceOf(state, order.position.assetId)

/** `help` is what an analyst did to this choice. */
function placeOrder(
  state: GameState,
  trader: StaffMember,
  { order, reason }: OrderPlan,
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

/** Their skill on the current assignment, without help. */
const getOwnSkill = (trader: StaffMember): number => getEffectiveness(trader) * MAX_SKILL

export function getTraderStyle(trader: StaffMember): TraderStyle {
  const skill = getOwnSkill(trader)
  return TRADER_STYLES.findLast(({ minSkill }) => skill >= minSkill) ?? TRADER_STYLES[0]
}

/** What a clumsy order of this size costs. */
export const getSlip = (trader: StaffMember, amount: number): number =>
  amount *
  readCurve(ORDER_SLIP, (trader.skills.execution ?? MIN_SKILL) * getOutput(trader)) *
  getPersonModifiers(trader).slipMult

/** Takes what a clumsy order costs. Traders do not see it coming, only a risk officer does. */
function paySlip(
  state: GameState,
  trader: StaffMember,
  accountId: AccountId,
  amount: number,
): GameState {
  const account = getAccount(state, accountId)
  if (!account) return state
  const slip = Math.min(Math.max(0, account.cash), getSlip(trader, amount))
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

function openPosition(
  state: GameState,
  trader: StaffMember,
  { def, shares, research }: Extract<Order, { kind: 'buy' }>,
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
    ...(thought && { thought }),
  }
  const next = {
    ...bought,
    desk: { ...bought.desk, positions: [...bought.desk.positions, position] },
  }
  return logTrade(next, trader, { assetId: def.id, actionType: 'buy', shares, total, reason, profit: null, parts: getParts(state, 'pick', research, null), ...(contact > 0 && { contact }), ...(thought && { thought }) })
}

function closePosition(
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
  const credited = reason === LEFTOVER ? sold : creditResult(sold, position, gross, costs)
  const next = noteParts(credited, position.traderId, parts)
  const closed = { ...next, desk: { ...next.desk, positions: next.desk.positions.filter((p) => p !== position) } }
  const { state: reviewed, mistake } = reviewTrade(closed, position, total - costBasis, getSelfKnowledge(trader))
  return logTrade(
    reviewed,
    trader,
    { assetId, actionType: 'sell', shares, total, reason, profit: total - costBasis, parts, ...(critical > 0 && { critical }), ...(thought && { thought }), ...(mistake && { mistake }), ...getEnding(state, position, gross, costs) },
  )
}

/** What is worth knowing about a whole trade once it is over. */
function getEnding(state: GameState, { assetId, thought, openedTick }: DeskPosition, gross: number, costs: number) {
  const cause = getSurprise(state, assetId, Math.sign(gross))
  return { costs, ...(cause && { cause }), ...(thought && { opened: { ...thought, tick: openedTick } }) }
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
  })
  const [sold, kept] = [take(share), take(1 - share)]
  const positions = state.desk.positions.flatMap((p) => (p === position ? [sold, kept] : p))
  const split = { ...state, desk: { ...state.desk, positions } }
  const next = closePosition(split, trader, sold, RULE)
  // Without a sale the trade stays in one piece.
  return next === split ? state : next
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
    next = logTrade(reviewed, trader, {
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
const getResultParts = (state: GameState, { research }: DeskPosition, gross: number): Contribution[] =>
  getParts(state, 'pick', research, gross * (research?.share ?? 0))

const noteParts = (state: GameState, traderId: string, parts: readonly Contribution[]): GameState =>
  parts.reduce((next, part) => noteContribution(next, traderId, part), state)

/**
 * Splits a closed trade between the trader and the analyst who helped. With a client's
 * money only the trade itself counts, because its result is not the firm's.
 */
function creditResult(
  state: GameState,
  { traderId, accountId, assetId, research }: DeskPosition,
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
          goodTrades: record.goodTrades + (gross > costs ? 1 : 0),
        },
      }
    }),
  }
}

function logTrade(
  state: GameState,
  trader: StaffMember,
  trade: Omit<DeskTrade, 'tick' | 'traderId' | 'traderName'>,
): GameState {
  const entry = { tick: state.tick, traderId: trader.id, traderName: trader.name, ...trade }
  return {
    ...state,
    desk: { ...state.desk, trades: [entry, ...state.desk.trades].slice(0, DESK_LOG_LENGTH) },
  }
}
