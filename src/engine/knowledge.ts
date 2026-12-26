import {
  KNOWLEDGE_CONTACT_CHANCE,
  KNOWLEDGE_CONTACT_DISCOUNT,
  KNOWLEDGE_DAYS,
  KNOWLEDGE_SKILL,
  KNOWLEDGE_TEACHES,
  KNOWLEDGE_USE,
  TICKS_PER_DAY,
} from '../data/config'
import { KNOWLEDGE_RANKS } from '../data/knowledge'
import { ROLES } from '../data/roles'
import type { AssetDefinition, GameState, KnowledgeState, StaffAssignment, StaffMember } from '../types/game'
import { getContactClimate } from './fieldClimate'
import { getMarket } from './listings'
import { hashText, nextUniform } from './rng'
import { getEffectiveness, isWorking } from './staffMember'
import { isFeatureOn } from './switches'

/**
 * How well people know the industries they work in. Days in a field are all that is kept,
 * and nobody ever forgets. What they are worth follows from the days, so every number here
 * can change without touching a save.
 */

export const createKnowledge = (): KnowledgeState => ({})

/** The industry that someone gets to know. Undefined for those who watch everything. */
function getField(state: GameState, assignment: StaffAssignment): string | undefined {
  switch (assignment.scope) {
    case 'macro':
      return undefined
    case 'sector':
      return assignment.sector
    case 'ticker':
      return getMarket(state).byId.get(assignment.assetId)?.sector
  }
}

const getDays = (state: GameState, staffId: string, field: string): number =>
  state.knowledge[staffId]?.[field] ?? 0

/** From 0 to 1. The first days teach the most, and there is always a little more to learn. */
const toShare = (days: number): number => days / (days + KNOWLEDGE_DAYS)

/** How much of a field somebody knows, from 0 to 1, whatever they work on now. `ahead` as in `getFieldBonus`, for days in it. */
export const getKnownShare = (state: GameState, staffId: string, field: string, ahead = 0): number =>
  isFeatureOn('fieldKnowledge') ? toShare(getDays(state, staffId, field) + ahead) : 0

/** Once per market day, also while the player is away. People who left take theirs along. */
export function learnFields(state: GameState): GameState {
  if (!isFeatureOn('fieldKnowledge')) return state
  const knowledge: KnowledgeState = {}
  for (const member of state.staff) {
    const known = state.knowledge[member.id]
    if (known) knowledge[member.id] = known
    const field = getField(state, member.assignment)
    if (!field || ROLES[member.role].isPost || !isWorking(member)) continue
    const days = getDays(state, member.id, field) + KNOWLEDGE_TEACHES[member.assignment.scope]
    knowledge[member.id] = { ...known, [field]: days }
  }
  return { ...state, knowledge }
}

export const updateKnowledge = (state: GameState): GameState =>
  state.tick % TICKS_PER_DAY === 0 ? learnFields(state) : state

/** What knowing a field does for someone's work there. */
export interface FieldBonus {
  /** Added to how well they do, where 1 is top skill. */
  skill: number
  /** How likely someone they know there sells them what they want to buy below the price. */
  contacts: number
}

const NOTHING: FieldBonus = { skill: 0, contacts: 0 }

/**
 * Whoever watches everything has little time for what they know about a field. `ahead` is
 * for people who think about what more days there would bring.
 */
export function getFieldBonus(state: GameState, { id, assignment }: StaffMember, field: string, ahead = 0): FieldBonus {
  if (!isFeatureOn('fieldKnowledge')) return NOTHING
  const days = getDays(state, id, field) + ahead * KNOWLEDGE_TEACHES[assignment.scope]
  const share = toShare(days) * KNOWLEDGE_USE[assignment.scope]
  return share > 0 ? { skill: KNOWLEDGE_SKILL * share, contacts: KNOWLEDGE_CONTACT_CHANCE * share * getContactClimate(state, field) } : NOTHING
}

/**
 * What a purchase costs less because a contact in the field sells it, or 0. It follows from
 * the day, the person and the asset, so it never changes the luck of anything else.
 */
export function getContactGain(state: GameState, member: StaffMember, def: AssetDefinition, amount: number): number {
  const { contacts } = getFieldBonus(state, member, def.sector)
  const luck = nextUniform(hashText(`contact:${member.id}:${def.id}:${state.tick}`))
  if (luck.value >= contacts) return 0
  // Whoever is good at their job gets a better deal.
  return amount * KNOWLEDGE_CONTACT_DISCOUNT * Math.min(1, getEffectiveness(member))
}

export interface KnownField {
  field: string
  share: number
  rank: string
  /** The next rank and the days until then. Null at the last one, or if they don't work there now. */
  next: { rank: string; days: number } | null
}

const getDaysFor = (share: number): number => (KNOWLEDGE_DAYS * share) / (1 - share)

/** What someone knows best, first. */
export function getKnownFields(state: GameState, member: StaffMember): KnownField[] {
  if (!isFeatureOn('fieldKnowledge')) return []
  const current = getField(state, member.assignment)
  const speed = KNOWLEDGE_TEACHES[member.assignment.scope]
  return Object.entries(state.knowledge[member.id] ?? {})
    .map(([field, days]) => {
      const share = toShare(days)
      const next = KNOWLEDGE_RANKS.find((rank) => rank.from > share)
      return {
        field,
        share,
        rank: KNOWLEDGE_RANKS.findLast((rank) => rank.from <= share)?.name ?? KNOWLEDGE_RANKS[0].name,
        next: next && field === current ? { rank: next.name, days: (getDaysFor(next.from) - days) / speed } : null,
      }
    })
    .sort((a, b) => b.share - a.share)
}
