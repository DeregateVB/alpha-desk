import {
  DAYS_PER_YEAR,
  DESK_HORIZON_DAYS,
  DESK_HURDLE,
  DESK_HYPE_SCALE,
  MARKET_VOLATILITY,
  MAX_SKILL,
  RISK_CAUTION,
  RISK_JUDGMENT_SCALE,
  RISK_NORMAL_SHARE,
  RISK_NORMAL_VOLATILITY,
  RISK_REVIEW_DAYS,
  RISK_STAMP_DAYS,
  RISK_STOP_BAR,
  RISK_STOP_DAYS,
  RISK_STRICT_BAR,
  TICKS_PER_DAY,
} from '../data/config'
import { RISK_LIMIT } from '../data/skillCurves'
import type {
  AccountId,
  AssetDefinition,
  AssetId,
  DeskPosition,
  GameModifiers,
  GameState,
  RiskState,
  StaffMember,
  WaitingCall,
} from '../types/game'
import { REGIMES_BY_ID } from '../data/regimes'
import { getAccount } from './accounts'
import { isPromised } from './deals'
import { decide, judge, readCurve } from './decision'
import { getMarket } from './listings'
import { rollMoment } from './moments'
import { nextUniform } from './rng'
import { hasAbility } from './abilities'
import { getNature, getPersonModifiers } from './person'
import { watchCall } from './staffReports'
import { getHype, type Outlook } from './signals'
import { findPostHolder, getEffectiveness } from './staffMember'
import { getFloat } from './supply'
import { quoteSell } from './trading'
import { getAccountWorth } from './worth'
import { canDo } from './staffTasks'
import { getCheckChance } from './watching'

/**
 * The risk officer of an account. They look at orders before they go out, limit how much of
 * the account goes into one asset, and now and then close a trade that is not worth its
 * danger, which nobody may buy again for a while. Skill decides whether the right orders are
 * refused and the right trades closed: a bad officer panics after a fall.
 *
 * This file only decides. The desk carries it out, like every other trade.
 */

export const createRiskState = (): RiskState => ({ stops: [], refused: {} })

export const isStopped = (state: GameState, accountId: AccountId, assetId: AssetId): boolean =>
  state.risk.stops.some((stop) => stop.accountId === accountId && stop.assetId === assetId)

export const getRiskOfficer = (state: GameState, accountId: AccountId): StaffMember | undefined =>
  findPostHolder(state, 'limitRisk', [accountId])

// A fund holds many stocks, so it swings like the market.
const getVolatility = (def: AssetDefinition): number =>
  def.kind === 'stock' ? def.volatility : MARKET_VOLATILITY

/** The part of an account that this officer allows in one asset with normal swings. */
export const getAssetLimit = (officer: StaffMember): number =>
  readCurve(RISK_LIMIT, getEffectiveness(officer) * MAX_SKILL) / getPersonModifiers(officer).cautionMult

/** How well they judge now. Some are better when everybody else is afraid. */
export function getOfficerSkill(state: GameState, officer: StaffMember): number {
  const isFalling = REGIMES_BY_ID.get(state.macro.regimeId)?.tone === 'down'
  const factor = isFalling ? getPersonModifiers(officer).crisisMult : 1
  return Math.min(MAX_SKILL, getEffectiveness(officer) * MAX_SKILL * factor)
}

/** Money that the traders of an account may still put into one asset. No officer, no limit. */
export function getRoomReader(
  state: GameState,
  accountId: AccountId,
): (def: AssetDefinition) => number {
  const account = getAccount(state, accountId)
  const officer = getRiskOfficer(state, accountId)
  if (!account || !officer) return () => Infinity
  const limit = getAssetLimit(officer) * getAccountWorth(state, account)
  return (def) => {
    const shares = state.desk.positions.reduce(
      (sum, p) => sum + (p.accountId === accountId && p.assetId === def.id ? p.shares : 0),
      0,
    )
    const allowed = limit * (RISK_NORMAL_VOLATILITY / getVolatility(def))
    return Math.max(0, allowed - shares * (state.assets[def.id]?.price ?? 0))
  }
}

/** What the danger of a position costs, as a return over the horizon. Grows with size and swings. */
function getDanger(def: AssetDefinition, shareOfAccount: number): number {
  const variance = getVolatility(def) ** 2 * (DESK_HORIZON_DAYS / DAYS_PER_YEAR)
  return RISK_CAUTION * variance * (shareOfAccount / RISK_NORMAL_SHARE)
}

/**
 * The officer looks at some orders before they go out, and refuses what they think loses
 * money. `value` is what it is really worth, costs included. A weak officer also refuses
 * good ones, and lets bad ones pass.
 */
export function checkOrder(
  state: GameState,
  accountId: AccountId,
  value: number,
  amount: number,
  /** What the order is about, to see later whether they were right. */
  subject?: Pick<WaitingCall, 'assetId' | 'side' | 'costs'>,
  traderId?: string,
): { state: GameState; isRefused: boolean } {
  const officer = getRiskOfficer(state, accountId)
  if (!officer || !canDo(officer, 'checkOrders')) return { state, isRefused: false }
  const luck = nextUniform(state.rngState)
  if (luck.value >= getCheckChance(state, officer, traderId)) return { state: { ...state, rngState: luck.rngState }, isRefused: false }
  const skill = getOfficerSkill(state, officer)
  const { rngState, estimate } = judge(luck.rngState, value, amount * RISK_JUDGMENT_SCALE, skill)
  const bar = amount * RISK_STRICT_BAR * (getNature(officer).strict ?? 0)
  if (estimate >= bar) return { state: { ...state, rngState }, isRefused: false }
  const refused = { ...state.risk.refused, [officer.id]: (state.risk.refused[officer.id] ?? 0) + 1 }
  let next: GameState = { ...state, rngState, risk: { ...state.risk, refused } }
  if (subject?.side === -1 && hasAbility(officer, 'redStamp') && !isStopped(state, accountId, subject.assetId)) {
    next = forbid(next, accountId, subject.assetId, officer.id, RISK_STAMP_DAYS)
  }
  return {
    state: subject ? watchCall(next, { ...subject, personId: officer.id, accountId, amount }) : next,
    isRefused: true,
  }
}

/** How long nobody may buy what this officer closed. */
export const getStopDays = (officer: StaffMember): number =>
  RISK_STOP_DAYS * getPersonModifiers(officer).stopDaysMult

interface StopChoice {
  state: GameState
  /** Null if nothing has to go. */
  position: DeskPosition | null
}

export function findStop(
  state: GameState,
  accountId: AccountId,
  mods: GameModifiers,
  getOutlook: (def: AssetDefinition) => Outlook,
): StopChoice {
  const account = getAccount(state, accountId)
  const officer = getRiskOfficer(state, accountId)
  const isReview = state.tick % (RISK_REVIEW_DAYS * TICKS_PER_DAY) === 0
  if (!isReview || !account || !officer || !canDo(officer, 'stopTrades')) return { state, position: null }
  const worth = Math.max(1, getAccountWorth(state, account))
  const { cautionMult } = getPersonModifiers(officer)

  const priceOf = (assetId: AssetId) => state.assets[assetId]?.price ?? 0
  const positions = state.desk.positions.filter((position) => position.accountId === accountId && !isPromised(state, position))
  // Several traders can hold the same asset. The danger is that of all of them.
  const held = new Map<AssetId, number>()
  for (const { assetId, shares } of positions) {
    held.set(assetId, (held.get(assetId) ?? 0) + shares * priceOf(assetId))
  }

  const options = positions.flatMap((position) => {
    const def = getMarket(state).byId.get(position.assetId)
    if (!def) return []
    const price = priceOf(def.id)
    const amount = position.shares * price
    const danger = cautionMult * getDanger(def, (held.get(def.id) ?? 0) / worth)
    const costs = amount - quoteSell(price, position.shares, mods, getFloat(def)).total
    return {
      choice: position,
      value: amount * (DESK_HURDLE - RISK_STOP_BAR + danger - getOutlook(def).expected) - costs,
      // After a fall everything looks dangerous.
      temptation: amount * DESK_HYPE_SCALE * Math.max(0, -getHype(state, def)),
      scale: amount * RISK_JUDGMENT_SCALE,
      leans: { strict: 1 },
    }
  })
  const { rngState, picked } = decide(
    state.rngState,
    options,
    getOfficerSkill(state, officer),
    getNature(officer),
  )
  const decided = { ...state, rngState }
  if (!picked) return { state: decided, position: null }
  let next: GameState = decided
  // Someone with experience sometimes notices that it was only panic.
  const isMistake = options.some(({ choice, value }) => choice === picked.choice && value <= 0)
  if (isMistake) {
    const moment = rollMoment(decided, officer.id, 'secondThought')
    next = moment.state
    if (moment.happens) return { state: next, position: null }
  }
  const days = getStopDays(officer)
  const { assetId, shares } = picked.choice
  const amount = shares * priceOf(assetId)
  next = watchCall(next, { personId: officer.id, accountId, assetId, side: -1, amount, costs: 0 })
  return { state: forbid(next, accountId, picked.choice.assetId, officer.id, days), position: picked.choice }
}

/** Nobody may buy an asset for some days. A rule of the house gives no officer. */
export function forbid(
  state: GameState,
  accountId: AccountId,
  assetId: AssetId,
  officerId = '',
  days = RISK_STOP_DAYS,
): GameState {
  const stop = {
    accountId,
    assetId,
    officerId,
    price: state.assets[assetId]?.price ?? 0,
    endsTick: state.tick + Math.round(days) * TICKS_PER_DAY,
  }
  // A colleague's part of the same asset does not start a second stop.
  const others = state.risk.stops.filter((s) => s.accountId !== accountId || s.assetId !== assetId)
  return { ...state, risk: { ...state.risk, stops: [...others, stop] } }
}

/** Lifts stops that are over, and notes whether the officer was right. */
export function reviewStops(state: GameState): GameState {
  const over = state.risk.stops.filter(({ endsTick }) => endsTick <= state.tick)
  if (over.length === 0) return state
  const staff = state.staff.map((member) => {
    const own = over.filter(({ officerId }) => officerId === member.id)
    if (own.length === 0) return member
    // A company that is gone has fallen all the way.
    const right = own.filter(({ assetId, price }) => (state.assets[assetId]?.price ?? 0) < price)
    const { record } = member
    return {
      ...member,
      record: {
        ...record,
        closedTrades: record.closedTrades + own.length,
        goodTrades: record.goodTrades + right.length,
      },
    }
  })
  const stops = state.risk.stops.filter((stop) => !over.includes(stop))
  return { ...state, staff, risk: { ...state.risk, stops } }
}
