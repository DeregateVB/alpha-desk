import { MAX_SKILL, SEARCH_FADE, SEARCH_PULL, SEARCH_PULL_END, SEARCH_WORTH, TICKS_PER_DAY, HR_REVIEW_DAYS } from '../data/config'
import type { AttentionPlan, GameState, StaffMember } from '../types/game'
import { getMainStaff } from './accounts'
import { reviewParts, type Candidate, type Parts } from './helping'
import { getHrAttention, getRoom, SEARCHING } from './hrTime'
import { getHrManager } from './insight'
import { getNature } from './person'
import { getEffectiveness, isWorking } from './staffMember'

/**
 * How an HR manager decides what to do with their time: look for new people, or help the
 * people of the firm to grow. Whoever still has a lot in them is worth it most, and skill
 * decides how well the manager sees that.
 */

/** Why somebody got the last part of the time. */
export const CARE_REASONS: Readonly<Record<string, string>> = {
  worth: 'Can still grow a lot',
  stars: 'Prefers to help the best',
  even: 'Everyone gets a turn',
}

export const SEARCH_REASONS: Readonly<Record<string, string>> = {
  worth: 'Hopes to find somebody better',
  talents: 'Loves to meet new people',
}

/** What each more part brings, less and less. */
const getShare = (units: number): number => units / (units + 1)

function review(state: GameState, manager: StaffMember, before: AttentionPlan | undefined): GameState {
  const team = getMainStaff(state.staff).filter((member) => member.id !== manager.id && isWorking(member))
  const attention = getHrAttention(manager)
  const search = (units: number) => SEARCH_WORTH * (units / attention) ** SEARCH_FADE
  const getCandidates = (parts: Parts, known: string | null): Candidate[] => {
    const units = (id: string) => parts[id]?.units ?? 0
    const met = units(SEARCHING)
    return [
      ...team.map((member) => ({
        id: member.id,
        value: getRoom(member) * (getShare(units(member.id) + 1) - getShare(units(member.id))),
        quality: getEffectiveness(member),
        helped: units(member.id),
        isKnown: known === member.id,
      })),
      {
        id: SEARCHING,
        value: search(met + 1) - search(met),
        quality: 0,
        helped: met,
        // Nobody forgets that there are people outside.
        isKnown: true,
        leans: { talents: met / attention < SEARCH_PULL_END ? SEARCH_PULL : 0 },
      },
    ]
  }
  const here = new Set([SEARCHING, ...team.map(({ id }) => id)])
  const { rngState, parts } = reviewParts(
    state.attention.rngState,
    Object.fromEntries(Object.entries(before?.parts ?? {}).filter(([id]) => here.has(id))),
    attention,
    state.tick,
    getCandidates,
    getEffectiveness(manager) * MAX_SKILL,
    getNature(manager),
  )
  const plan: AttentionPlan = {
    nextTick: state.tick + HR_REVIEW_DAYS * TICKS_PER_DAY,
    parts,
    together: before?.together ?? {},
  }
  return { ...state, attention: { rngState, people: { ...state.attention.people, [manager.id]: plan } } }
}

/** Once per market day: the HR manager looks at their time if it is due. */
export function planHrTime(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const manager = getHrManager(state)
  const plan = manager && state.attention.people[manager.id]
  return manager && (plan?.nextTick ?? 0) <= state.tick ? review(state, manager, plan) : state
}
