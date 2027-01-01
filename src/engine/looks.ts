import {
  FIRST_BUY_SHARE,
  FIRST_LOOK_SHARE,
  IMPRESSION_DAYS,
  LOOK_AGAIN_DAYS,
  LOOK_DAYS,
  LOOK_SPREAD,
  SMALL_SUDDEN_MOVE,
  SUDDEN_CHECK_DAYS,
  SUDDEN_MOVE,
  TICKS_PER_DAY,
} from '../data/config'
import { LOOK_PATIENCE } from '../data/skillCurves'
import type { DeskLook, GameState, StaffMember, OptionKind } from '../types/game'
import { PROMOTABLE_ARCHETYPE } from '../data/promotions'
import { hasAbility } from './abilities'
import { FIRM_ID } from './accounts'
import { readCurve } from './decision'
import { nameTraded } from './options'
import { getAssetLabel } from './listings'
import { getPersonModifiers } from './person'
import { hashText, nextUniform } from './rng'

/**
 * The time that a trader takes before an order. They pick one thing that looks good, study
 * it for a while, and only then decide whether they really do it. This file only knows how
 * long that takes. What they pick and what comes of it is up to the desk.
 */

export const getLook = (state: GameState, traderId: string): DeskLook | undefined => state.desk.looks[traderId]

export function endLook(state: GameState, traderId: string): GameState {
  const { [traderId]: _over, ...looks } = state.desk.looks
  return { ...state, desk: { ...state.desk, looks } }
}

/** How long someone with this skill studies something, before hurry and luck. */
export const getLookDays = (trader: StaffMember, skill: number): number =>
  LOOK_DAYS * readCurve(LOOK_PATIENCE, skill) * getPersonModifiers(trader).lookMult * (hasAbility(trader, 'secondOrder') ? 0.5 : 1)

/**
 * How long somebody waits who found nothing. Fast people are back sooner, but never before
 * their first impressions have changed, and slow ones wait no longer than anybody else.
 */
export const getLookAgainDays = (trader: StaffMember, skill: number, studyTime = 1): number =>
  Math.min(LOOK_AGAIN_DAYS, Math.max(IMPRESSION_DAYS, (LOOK_AGAIN_DAYS * getLookDays(trader, skill) * studyTime) / LOOK_DAYS))

/** The first purchase of an intern of the firm. Nothing else is ever faster for it. */
const isFirstBuy = ({ desk }: GameState, { id, archetypeId, accountId, record }: StaffMember): boolean =>
  archetypeId === PROMOTABLE_ARCHETYPE &&
  accountId === FIRM_ID &&
  record.closedTrades === 0 &&
  !desk.positions.some(({ traderId }) => traderId === id)

/** `subject` is null when nothing looks good, so they wait a little and search again. */
export function startLook(
  state: GameState,
  trader: StaffMember,
  subject: DeskLook['subject'],
  /** Share of their budget that is invested. Whoever has idle money is in more of a hurry to buy. */
  investedShare: number,
  skill: number,
  /** Share of the usual time that they need, thanks to a program. */
  studyTime = 1,
): GameState {
  const luck = nextUniform(state.rngState)
  const usual = subject ? getLookDays(trader, skill) * studyTime : getLookAgainDays(trader, skill, studyTime)
  const hurry = subject?.action === 'sell' ? 1 : FIRST_LOOK_SHARE + (1 - FIRST_LOOK_SHARE) * Math.min(1, investedShare)
  const first = subject?.action === 'buy' && isFirstBuy(state, trader) ? FIRST_BUY_SHARE : 1
  const days = usual * hurry * first * (1 + LOOK_SPREAD * (2 * luck.value - 1))
  const look = { subject, untilTick: state.tick + Math.max(1, Math.round(days)) * TICKS_PER_DAY }
  return {
    ...state,
    rngState: luck.rngState,
    desk: { ...state.desk, looks: { ...state.desk.looks, [trader.id]: look } },
  }
}

/** Whoever studies something still hears big news, but not every moment. Not all at once either. */
export const isWatchingNews = ({ tick }: GameState, trader: StaffMember): boolean =>
  hasAbility(trader, 'onTheWire') || (Math.floor(tick / TICKS_PER_DAY) + hashText(trader.id)) % SUDDEN_CHECK_DAYS === 0

/** How much news has to move a price before someone drops everything for it. */
export const getSuddenMove = (trader: StaffMember): number =>
  hasAbility(trader, 'onTheWire') ? SMALL_SUDDEN_MOVE : SUDDEN_MOVE

export interface LookView {
  /** Null when they found nothing worth the money. */
  subject: { action: 'buy' | 'sell'; ticker: string; option: OptionKind | null } | null
  daysLeft: number
}

export function getLookView(state: GameState, traderId: string): LookView | null {
  const look = getLook(state, traderId)
  if (!look) return null
  return {
    subject: look.subject && {
      action: look.subject.action,
      ticker: getAssetLabel(state, look.subject.assetId).ticker,
      option: look.subject.option ?? null,
    },
    daysLeft: Math.max(0, look.untilTick - state.tick) / TICKS_PER_DAY,
  }
}

/** What they think about beside that, in the same words. */
export const getSideLookViews = (state: GameState, traderId: string): string[] =>
  (state.desk.sideLooks?.[traderId] ?? []).flatMap(({ subject }) =>
    subject ? `${subject.action === 'buy' ? 'buying' : 'selling'} ${nameTraded(getAssetLabel(state, subject.assetId).ticker, subject.option)}` : [])
