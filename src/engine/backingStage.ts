import {
  LEADER_LUCK,
  LEADER_MOST,
  LEADER_WORDS_RELIEF,
  LEADER_WORDS_SHARE,
  MAX_SKILL,
  TICKS_PER_DAY,
} from '../data/config'
import type { AccountId, GameState, StaffMember } from '../types/game'
import { isClientAccount } from './accounts'
import { getAttention, getBackingStrength, getDeskLeader, getDeskTraders, getPool, getReviewDays, splitMoney } from './backing'
import { reviewParts, type Candidate, type Parts } from './helping'
import { rollMoment } from './moments'
import { getModifiers } from './modifiers'
import { getNature, getPersonModifiers } from './person'
import { getEffectiveness, isWorking } from './staffMember'
import { getOpenResult } from './staffReports'

/**
 * How a desk leader decides whom to back. At each look they take back what they gave to
 * people who are away, think again about one more part, and give all of it to somebody.
 * So the split changes step by step, and a leader who looks more often is faster to
 * notice that somebody is gone. Skill decides how well they judge it.
 */

/** Why somebody got the last part of the attention. */
export const BACKING_REASONS: Readonly<Record<string, string>> = {
  worth: 'Makes the most of more money',
  temptation: 'On a roll',
  stars: 'The best get the most',
  even: 'Everyone gets a turn',
}

/** What one more part would bring with each trader who is there, on this desk and with this money. */
function getCandidates(state: GameState, leader: StaffMember, traders: readonly StaffMember[], parts: Parts, known: string | null): Candidate[] {
  const pool = getPool(state, leader.accountId, traders)
  const strength = getBackingStrength(leader)
  const { bookLimitMult } = getModifiers(state)
  const qualities = traders.map((trader) => (isWorking(trader) ? getEffectiveness(trader) : 0))
  const getWorth = (extraId: string | null) =>
    splitMoney(pool, traders, (id) => (parts[id]?.units ?? 0) + (id === extraId ? 1 : 0), strength, bookLimitMult).reduce(
      (sum, money, i) => sum + money * (qualities[i] ?? 0),
      0,
    )
  const now = getWorth(null)
  const most = Math.ceil(getAttention(leader) * LEADER_MOST)
  const { temptationMult } = getPersonModifiers(leader)
  const people = traders.flatMap((trader, i): Candidate[] =>
    isWorking(trader) && (parts[trader.id]?.units ?? 0) < most
      ? [{ id: trader.id, value: getWorth(trader.id) - now, quality: qualities[i] ?? 0, helped: parts[trader.id]?.units ?? 0, isKnown: trader.id === known }]
      : [],
  )
  const scale = Math.max(0, ...people.map(({ value }) => value))
  return people.map((person) => {
    const trader = traders.find(({ id }) => id === person.id)
    return { ...person, temptation: trader ? scale * getLuck(state, trader) * temptationMult : 0 }
  })
}

/** How their open trades look at the moment, which says little about how good they are. -1 to 1. */
function getLuck(state: GameState, trader: StaffMember): number {
  const cost = state.desk.positions
    .filter(({ traderId, accountId }) => traderId === trader.id && accountId === trader.accountId)
    .reduce((sum, { costBasis }) => sum + costBasis, 0)
  return cost > 0 ? Math.min(1, Math.max(-1, (LEADER_LUCK * getOpenResult(state, trader)) / cost)) : 0
}

/** One look at a desk. */
function review(state: GameState, leader: StaffMember, traders: readonly StaffMember[]): GameState {
  const { accountId } = leader
  const here = new Set(traders.filter(isWorking).map(({ id }) => id))
  const { rngState, parts } = reviewParts(
    state.backing.rngState,
    Object.fromEntries(Object.entries(state.backing.desks[accountId]?.traders ?? {}).filter(([id]) => here.has(id))),
    getAttention(leader),
    state.tick,
    (parts, known) => getCandidates(state, leader, traders, parts, known),
    getEffectiveness(leader) * MAX_SKILL,
    getNature(leader),
  )
  const nextTick = state.tick + getReviewDays(leader) * TICKS_PER_DAY
  return { ...state, backing: { rngState, desks: { ...state.backing.desks, [accountId]: { nextTick, traders: parts } } } }
}

/** A special moment: a talk that gives the most tired trader of the desk new strength. */
function findRightWords(state: GameState, leader: StaffMember, traders: readonly StaffMember[]): GameState {
  const [tired] = traders.filter(isWorking).sort((a, b) => b.burnout - a.burnout)
  if (!tired || tired.burnout < LEADER_WORDS_RELIEF) return state
  const { state: next, happens } = rollMoment(state, leader.id, 'rightWords', LEADER_WORDS_SHARE)
  if (!happens) return next
  const staff = next.staff.map((m) => (m.id === tired.id ? { ...m, burnout: m.burnout - LEADER_WORDS_RELIEF } : m))
  return { ...next, staff }
}

/** Once per market day: every leader who is due looks at their desk. */
export function backTraders(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const accountIds = new Set<AccountId>(state.staff.map(({ accountId }) => accountId))
  let next = state
  for (const accountId of accountIds) {
    if (isClientAccount(accountId) || (state.backing.desks[accountId]?.nextTick ?? 0) > state.tick) continue
    const leader = getDeskLeader(next, accountId)
    if (!leader) continue
    const traders = getDeskTraders(next, accountId)
    next = findRightWords(review(next, leader, traders), leader, traders)
  }
  return next
}
