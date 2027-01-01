import { getWorkSkill } from './staffMember'
import { TICKS_PER_DAY, WATCH_STRICT, WATCH_TRUST } from '../data/config'
import type { AttentionPlan, GameState, StaffMember } from '../types/game'
import { isClientAccount } from './accounts'
import { getDeskTraders } from './backing'
import { getTraderBudget } from './desk'
import { reviewParts, type Candidate, type Parts } from './helping'
import { getNature, getPersonModifiers } from './person'
import { getRiskOfficer } from './riskOffice'
import { getEffectiveness, isWorking } from './staffMember'
import { getCheckedShare, getWatchAttention, getWatched, getWatchReviewDays } from './watching'

/**
 * How a risk officer decides whom to watch. Checking a weak trader saves money, and
 * checking a great one mostly costs good trades. So with a team of masters they sit back,
 * unless they are strict.
 */

/** Why somebody got the last part of the attention. */
export const WATCH_REASONS: Readonly<Record<string, string>> = {
  worth: 'Most to lose without a second look',
  strict: 'Nobody is above the rules',
  stars: 'Most money, most danger',
  even: 'Everyone is checked in turn',
}

/** Below 0 for somebody whom the officer trusts more than their own second look. Whoever falls for hype needs one more. */
const getNeed = (trader: StaffMember, trust: number): number =>
  trust - getEffectiveness(trader) / Math.sqrt(getPersonModifiers(trader).temptationMult)

function review(state: GameState, officer: StaffMember, before: AttentionPlan | undefined): GameState {
  const nature = getNature(officer)
  const trust = WATCH_TRUST + WATCH_STRICT * (nature.strict ?? 0)
  const traders = getDeskTraders(state, officer.accountId)
    .filter(isWorking)
    .map((trader) => ({ id: trader.id, quality: getEffectiveness(trader), worth: getTraderBudget(state, trader).limit * getNeed(trader, trust), isTrusted: getNeed(trader, WATCH_TRUST) <= 0 }))
  const getCandidates = (parts: Parts, known: string | null): Candidate[] =>
    traders.map(({ id, quality, worth }) => {
      const units = parts[id]?.units ?? 0
      return {
        id,
        value: worth * (getCheckedShare(officer, units + 1) - getCheckedShare(officer, units)),
        quality,
        helped: units,
        isKnown: known === id,
      }
    })
  const here = new Set(traders.map(({ id }) => id))
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => here.has(id))),
    getWatchAttention(officer),
    state.tick,
    getCandidates,
    getWorkSkill(officer),
    nature,
  )
  // Only somebody strict looks at people whom everybody else would trust.
  const trusted = new Set(traders.filter(({ isTrusted }) => isTrusted).map(({ id }) => id))
  const plan: AttentionPlan = {
    nextTick: state.tick + getWatchReviewDays(officer) * TICKS_PER_DAY,
    parts: Object.fromEntries(Object.entries(parts).map(([id, part]) => [id, trusted.has(id) ? { ...part, reason: 'strict' } : part])),
    together: before?.together ?? {},
  }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [officer.id]: plan } } }
}

/** Once per market day: every risk officer who is due looks at their traders. */
export function watchTraders(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  let next = state
  for (const accountId of new Set(state.staff.map((member) => member.accountId))) {
    const officer = isClientAccount(accountId) ? undefined : getRiskOfficer(next, accountId)
    if (!officer) continue
    const plan = getWatched(next, officer) && next.attention.people[officer.id]
    if ((plan?.nextTick ?? 0) <= state.tick) next = review(next, officer, plan)
  }
  return next
}
