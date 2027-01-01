import { getWorkSkill } from './staffMember'
import { OFFICE_REVIEW_DAYS, TICKS_PER_DAY } from '../data/config'
import type { AttentionPlan, GameState, StaffMember } from '../types/game'
import { getMainStaff } from './accounts'
import { reviewParts, type Candidate, type Parts } from './helping'
import { getOfficeManager } from './housekeeping'
import { getOfficeAttention, getOfficeParts, getSupport } from './officeTime'
import { getNature } from './person'
import { getEffectiveness, isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * How an office manager decides whom to look after. Whoever does more for the firm is worth
 * it more, and so is whoever is tired. Then everybody gets what their part brings.
 */

/** Why somebody got the last part of the time, if there is more to say than that the firm needs them. */
export const SUPPORT_REASONS: Readonly<Record<string, string>> = {
  stars: 'Prefers to look after the best',
  even: 'Everyone gets a turn',
}

const getShare = (units: number): number => units / (units + 1)

function review(state: GameState, manager: StaffMember, before: AttentionPlan | undefined): GameState {
  const team = getMainStaff(state.staff).filter((member) => member.id !== manager.id && isWorking(member))
  const getCandidates = (parts: Parts, known: string | null): Candidate[] =>
    team.map((member) => {
      const units = parts[member.id]?.units ?? 0
      const quality = getEffectiveness(member)
      return {
        id: member.id,
        value: quality * (1 + member.burnout) * (getShare(units + 1) - getShare(units)),
        quality,
        helped: units,
        isKnown: known === member.id,
      }
    })
  const here = new Set(team.map(({ id }) => id))
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => here.has(id))),
    getOfficeAttention(manager),
    state.tick,
    getCandidates,
    getWorkSkill(manager),
    getNature(manager),
  )
  const plan: AttentionPlan = {
    nextTick: state.tick + OFFICE_REVIEW_DAYS * TICKS_PER_DAY,
    parts,
    together: before?.together ?? {},
  }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [manager.id]: plan } } }
}

/** Once per market day: the office manager looks at their time if it is due, and people get what it brings. */
export function supportPeople(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const manager = isFeatureOn('officeTime') ? getOfficeManager(state) : undefined
  const plan = manager && state.attention.people[manager.id]
  const next = manager && (plan?.nextTick ?? 0) <= state.tick ? review(state, manager, plan) : state
  const parts = manager ? getOfficeParts(next, manager) : undefined
  const isIdle = !parts && next.staff.every(({ support }) => support === undefined)
  if (isIdle) return next
  const staff = next.staff.map((member) => {
    const part = parts?.[member.id]
    if (part && manager) return { ...member, support: getSupport(manager, part.units) }
    if (!member.support) return member
    const { support: _, ...alone } = member
    return alone
  })
  return { ...next, staff }
}
