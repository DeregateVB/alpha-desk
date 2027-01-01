import { DESK_HURDLE, RISK_AXE_TRADES, TICKS_PER_DAY } from '../data/config'
import type { AccountId, AssetDefinition, GameModifiers, GameState, StaffMember, TradeThought } from '../types/game'
import { hasAbility } from './abilities'
import { getAccount } from './accounts'
import { getChain } from './chains'
import type { Decision, Reason } from './decision'
import { decide } from './decision'
import { findOnly, findOrders, findPayoutSales, findReassigned } from './desk/options'
import { carryOut } from './desk/carryOut'
import { closePosition, getOrderAmount } from './desk/orders'
import {
  createView,
  formOpinion,
  getDirection,
  getOwnSkill,
  getPositionShare,
  getSlip,
  getSubject,
  getTrapReason,
  getWantedMoney,
  mustRaiseCash,
  priceOf,
  RUMOUR,
  STOPPED,
} from './desk/trader'
import type { OrderPlan, OrderSource, TraderView } from './desk/trader'
import { createSpare, runSideLooks } from './desk/sideLooks'
import { explainLeft, isHeard, notePass } from './desk/passes'
import type { PassCode, SkipNote } from './desk/passes'
import { findDecidingGoal, getDrive } from './lifeGoals'
import { getRemembered } from './memories'
import { getCrowdDoubt, getPeerView } from './peers'
import { getCrowdedShare } from './supply'
import { getMarket } from './listings'
import { endLook, getLook, getSuddenMove, isWatchingNews, startLook } from './looks'
import { getModifiers } from './modifiers'
import { getProgramEffects, getStudyTime } from './programs'
import { noteQuiet, noteTurnedDown } from './secondThoughts'
import type { Outcome } from './proof'
import { findAvoided, findCaused, getDecidingPerks, noteProof, withoutPerk } from './proof'
import { checkOrder, findStop, getRiskOfficer, reviewStops } from './riskOffice'
import { CHAINS, getOutlooks, SIGNALS } from './signals'
import type { Outlook } from './signals'
import { getWorkSkill, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { getRoundTripCosts } from './trading'
import { getWatchlist } from './watchlist'

/**
 * The trading desk. A trader looks at everything they could do, picks what looks best,
 * studies it for a while, and then does it or not. Only big news, a rule of the house, the
 * risk officer and investors who leave cannot wait. The steps are kept apart so that each
 * can change alone:
 *
 *   signals.ts       what is true about each asset
 *   opinions.ts      what a trader makes of it
 *   desk/options.ts  what a trader could do about it
 *   decision.ts      which of it they pick, given their skill
 *   looks.ts         how long they study it before they decide
 *   desk/orders.ts   carries it out with the same actions as the player
 */
export * from './desk/options'
export * from './desk/optionOrders'
export * from './desk/orders'
export * from './desk/trader'

/** Trades once per market day. Other ticks change nothing. */
export function runDesk(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  state = reviewStops(state)
  // Even someone at rest answers when investors want their money back.
  const traders = state.staff.filter((m) => {
    const account = getAccount(state, m.accountId)
    return canDo(m, 'trade') && (isWorking(m) || (account && mustRaiseCash(state, account)))
  })
  if (isHeard()) {
    for (const m of state.staff) {
      if (canDo(m, 'trade') && !traders.includes(m)) notePass({ tick: state.tick, traderId: m.id, accountId: m.accountId, code: 'resting', subject: null, amount: 0, limit: 0, skips: [] })
    }
  }
  if (traders.length === 0) return state
  // The actions price orders with fresh modifiers, so the plans do too.
  const mods = getModifiers(state)
  // All that somebody has to know to hear big news, without the work of a whole outlook.
  const sudden = SIGNALS.filter(({ isSudden }) => isSudden)
  // Colleagues in the same account know the same.
  const outlooks = new Map(
    [...new Set(traders.map(({ accountId }) => accountId))].map((accountId) => [
      accountId,
      { getOutlook: getOutlooks(state, mods, SIGNALS, accountId), getNews: getOutlooks(state, mods, sudden, accountId) },
    ]),
  )
  // Risk officers go first, so that a trader cannot sell and buy around them.
  for (const [accountId, { getOutlook }] of outlooks) state = runRiskOfficer(state, accountId, mods, getOutlook)
  const traded = traders.reduce((next, trader) => {
    const known = outlooks.get(trader.accountId)
    return known ? runTrader(next, trader, mods, known) : next
  }, state)
  // First everybody gets their turn, and then whoever can think of more. Another one starts each day, so nobody always gets the last of it.
  const spare = createSpare()
  const first = Math.floor(state.tick / TICKS_PER_DAY) % traders.length
  return [...traders.slice(first), ...traders.slice(0, first)].reduce((next, trader) => {
    const known = outlooks.get(trader.accountId)
    return known ? runSideLooks(next, trader, spare, (now) => runTrader(now, trader, mods, known, true)) : next
  }, traded)
}

/** The risk officer of an account may close one position at a time, whoever looks after it. With a fire axe, a few. */
function runRiskOfficer(
  state: GameState,
  accountId: AccountId,
  mods: GameModifiers,
  getOutlook: TraderView['getOutlook'],
): GameState {
  const officer = getRiskOfficer(state, accountId)
  const most = officer && hasAbility(officer, 'fireAxe') ? RISK_AXE_TRADES : 1
  for (let i = 0; i < most; i++) {
    const { state: next, position } = findStop(state, accountId, mods, getOutlook)
    const trader = next.staff.find(({ id }) => id === position?.traderId)
    if (!position || !trader) return next
    state = closePosition(next, trader, position, STOPPED)
  }
  return state
}

/** What they had in mind when they chose this. */
function getThought(view: TraderView, plan: OrderPlan, reason: Reason): TradeThought | undefined {
  const { assetId, action: asked, option } = getSubject(plan)
  const action = getDirection(asked, option)
  const def = getMarket(view.state).byId.get(assetId)
  if (!def) return undefined
  if (reason === 'worth' || reason === 'temptation') return writeDown(view, def, action)
  const goalId = findDecidingGoal(view.state, view.trader, reason)
  return { ...writeDown(view, def, action), nature: reason, ...(goalId && { goalId }) }
}

/** From here on, somebody clearly sees a stock as better or worse than its rivals. */
const CLEAR_PEERS = 0.2

function writeDown(view: TraderView, def: AssetDefinition, action: 'buy' | 'sell'): TradeThought {
  const { outlook, opinion } = formOpinion(view, def)
  const { believed, tempted, read, knows, sure } = opinion
  // Whoever sells is fooled by a fall, and whoever buys by a rise.
  const isFooled = action === 'buy' ? tempted > 0 : tempted < 0
  const chain = def.kind === 'stock' && read[CHAINS] ? getChain(view.state, def) : null
  const memory = getRemembered(view.state, view.trader, def)
  const peers = getPeerView(view.state, view.trader, def)
  const crowd = getCrowdDoubt(view.state, def, view.trader) > 0 ? getCrowdedShare(view.state, def) : 0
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
    ...(Math.abs(peers) >= CLEAR_PEERS && { peers }),
    ...(crowd > 0 && { crowd }),
    ...(memory && { memory }),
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

function runTrader(
  state: GameState,
  trader: StaffMember,
  mods: GameModifiers,
  { getOutlook, getNews }: { getOutlook: TraderView['getOutlook']; getNews: TraderView['getOutlook'] },
  /** Whether this is about something they study beside the first thing. */
  isSide = false,
): GameState {
  const account = getAccount(state, trader.accountId)
  if (!account) return state
  const mustSell = mustRaiseCash(state, account)
  // A colleague may have raised enough by now.
  if (!mustSell && !isWorking(trader)) return state
  if (isSide && mustSell) return state
  const look = getLook(state, trader.id)
  const isStudying = look !== undefined && state.tick < look.untilTick
  const hearsNews = !isSide && isWatchingNews(state, trader)
  const skips: SkipNote[] = []
  let view: TraderView | null = null
  const note = (code: PassCode, plan: OrderPlan | null = null) =>
    isHeard() &&
    notePass({ tick: state.tick, traderId: trader.id, accountId: account.id, code, subject: plan && getSubject(plan), amount: plan ? getOrderAmount(state, plan.order) : 0, limit: view?.budget.limit ?? 0, skips })
  if (!mustSell && isStudying && !hearsNews) {
    note('studying')
    return state
  }

  view = createView(state, trader, account, mods, getOutlook)
  if (mustSell) {
    const { state: next, code, plan } = choose(state, view, findPayoutSales, { isChecked: false })
    note(code, plan)
    return next
  }
  if (hearsNews) {
    const find: OrderSource = (seen) => findOrders({ ...seen, isAsked: (def, action, option) => isSudden(getNews(def), getDirection(action, option), seen.trader) })
    const { state: next, isPlaced, code, plan } = choose(state, view, find)
    if (isPlaced || code === 'refused') note(code, plan)
    if (isPlaced) return endLook(noteQuiet(next, trader.id, true), trader.id)
    if (isStudying) {
      if (code !== 'refused') note('studying')
      return next
    }
    state = next
  }

  if (look?.subject) {
    // What spoke for it may be gone by now, or somebody else was faster.
    const find = findOnly(look.subject)
    const studied = { ...view, isStudied: true }
    const { state: next, code, plan } = choose(state, studied, find)
    if (isHeard()) {
      const options = find({ ...studied, note: (skip) => skips.push(skip) })
      if (code === 'dropped') explainLeft(skips, options, getDrive(state, trader))
    }
    note(code, plan)
    const left = code === 'dropped' && look.subject.action === 'buy' ? noteTurnedDown(next, trader.id, look.subject.assetId) : next
    return endLook(noteQuiet(left, trader.id, code === 'traded'), trader.id)
  }

  const { budget } = view
  const drive = getDrive(state, trader)
  const reassigned = findReassigned(trader, view.positions, getMarket(state))
  const options = reassigned ? [] : findOrders(isHeard() ? { ...view, note: (skip) => skips.push(skip) } : view)
  const { rngState, picked } = reassigned
    ? { rngState: state.rngState, picked: null }
    : decide(state.rngState, options, getWorkSkill(view.trader), drive)
  if (!picked) explainLeft(skips, options, drive)
  note(reassigned ? 'traded' : picked ? 'look' : 'nothing', reassigned ?? picked?.choice)
  const next = reassigned
    ? carryOut(state, trader, reassigned)
    : noteSearch(picked ? { ...state, rngState } : noteQuiet({ ...state, rngState }, trader.id, false), state.rngState, view, picked)
  return startLook(
    next,
    trader,
    picked && getSubject(picked.choice),
    budget.limit > 0 ? budget.invested / budget.limit : 1,
    getOwnSkill(view.trader),
    getStudyTime(getProgramEffects(state, trader), budget),
  )
}

/** Whether they would not want it if nothing had fooled them. */
function getOutcome({ state, getTraps }: TraderView, picked: Decision<OrderPlan>['picked']): Outcome | null {
  if (!picked) return null
  const subject = getSubject(picked.choice)
  const def = getMarket(state).byId.get(subject.assetId)
  // What perks prove is told in the words of shares, so calls and puts leave no proof.
  const isFooled = def && !subject.option && picked.tempted > 0 && picked.estimate <= picked.tempted
  return { ...subject, trap: isFooled ? (getTrapReason(getTraps(def)) === RUMOUR ? 'rumour' : 'hype') : null }
}

/** The same choice with the same luck, but without what one perk makes them fall for or like. */
function decideWithout(rngState: number, view: TraderView, perkId: string, find: OrderSource) {
  const other = { ...view, trader: withoutPerk(view.trader, perkId), note: undefined }
  return { ...decide(rngState, find(other), getWorkSkill(view.trader), getDrive(view.state, other.trader)), other }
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
function isSudden({ sudden: move }: Outlook, action: 'buy' | 'sell', trader: StaffMember): boolean {
  return (action === 'buy' ? move : -move) > getSuddenMove(trader)
}

/** Lets a trader pick one of these orders and carries it out, unless the risk officer refuses. */
function choose(
  state: GameState,
  view: TraderView,
  find: OrderSource,
  { isChecked = true } = {},
): { state: GameState; isPlaced: boolean; code: PassCode; plan: OrderPlan | null } {
  const options = find(view)
  if (options.length === 0) return { state, isPlaced: false, code: 'gone', plan: null }
  const { trader, account } = view
  const { rngState, picked } = decide(state.rngState, options, getWorkSkill(trader), getDrive(state, trader))
  const next = { ...state, rngState }
  const note = (after: GameState, code: PassCode) => ({
    state: noteDecision(after, state.rngState, view, picked, find, code === 'traded'),
    isPlaced: code === 'traded',
    code,
    plan: picked?.choice ?? null,
  })
  if (!picked) return isChecked ? note(next, 'dropped') : { state: next, isPlaced: false, code: 'dropped', plan: null }
  const plan = options.find(({ choice }) => choice === picked.choice)
  // Whoever has to raise cash has no choice, so there is nothing to explain.
  if (!plan || !isChecked) return { state: carryOut(next, trader, picked.choice, picked.help), isPlaced: true, code: 'traded', plan: picked.choice }
  const amount = getOrderAmount(state, picked.choice.order)
  const { assetId, action, option } = getSubject(picked.choice)
  const { fee, slippage } = getRoundTripCosts(amount, view.mods)
  const check = checkOrder(next, account.id, plan.value - getSlip(trader, amount, view.mods), amount, {
    assetId,
    side: getDirection(action, option) === 'buy' ? -1 : 1,
    // A sale only comes later, so nothing is saved by not doing it now.
    costs: action === 'buy' && !option ? fee + slippage : 0,
  }, trader.id)
  if (check.isRefused) return note(check.state, 'refused')
  return note(carryOut(check.state, trader, picked.choice, picked.help, getThought(view, plan.choice, picked.reason)), 'traded')
}
