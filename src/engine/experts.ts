import { EXPERT_BOOK, EXPERT_FIRST_FEELING, EXPERT_FROM, EXPERT_NATURE } from '../data/config'
import type { GameState, StaffAssignment, StaffMember } from '../types/game'
import type { Leanings } from './decision'
import { getKnownShare } from './knowledge'
import { getMarket } from './listings'
import { getPositions } from './positions'
import { hashText, nextUniform } from './rng'
import { isFeatureOn } from './switches'

/**
 * Traders who settle in the industry they know best. By nature, some want to know one thing
 * really well and others like a bit of everything. It is a leaning (`calling`) like any
 * other, so it pulls at the choice of a focus and never decides it alone. Nothing is saved:
 * it all follows from the person, what they know and what they hold.
 */

/** From -1 for somebody who likes variety to 1 for somebody who goes deep. It never changes. */
export function getDepth({ id, role }: Pick<StaffMember, 'id' | 'role'>): number {
  if (role !== 'trader' || !isFeatureOn('industryExperts')) return 0
  const { least, most } = EXPERT_NATURE
  return least + (most - least) * nextUniform(hashText(`depth:${id}`)).value
}

export const getCalling = (member: StaffMember): Leanings => {
  const depth = getDepth(member)
  return depth === 0 ? {} : { calling: depth }
}

/** From 0 to 1: how much at home somebody would feel with an assignment. */
export function createHomeReader(state: GameState, member: StaffMember): (assignment: StaffAssignment) => number {
  if (getDepth(member) === 0) return () => 0
  const held = new Map<string, number>()
  let all = 0
  for (const { assetId, shares } of getPositions(state, member)) {
    const def = getMarket(state).byId.get(assetId)
    if (!def) continue
    const worth = shares * (state.assets[assetId]?.price ?? 0)
    all += worth
    held.set(def.sector, (held.get(def.sector) ?? 0) + worth)
  }
  // Whoever knows no industry yet feels drawn to the one where their money already is.
  return (assignment) =>
    assignment.scope === 'sector'
      ? Math.max(getKnownShare(state, member.id, assignment.sector), all > 0 ? (EXPERT_FIRST_FEELING * (held.get(assignment.sector) ?? 0)) / all : 0)
      : 0
}

/** How much more money somebody handles well in an industry that they know. 1 for everybody else. */
export function getExpertBook(state: GameState, { id, role, assignment }: StaffMember, ahead = 0): number {
  if (role !== 'trader' || assignment.scope !== 'sector' || !isFeatureOn('industryExperts')) return 1
  return 1 + EXPERT_BOOK * getKnownShare(state, id, assignment.sector, ahead)
}

export interface ExpertView {
  /** The industry they are an expert in and work in. Null for everybody else. */
  field: string | null
  /** How much more money they handle there now, as a share. */
  moreMoney: number
  nature: string
}

const NATURES = [
  { from: 0.35, text: 'Wants to know one industry really well' },
  { from: 0, text: 'Happy with one industry or with many' },
  { from: -1, text: 'Likes a bit of everything' },
] as const

export function getExpertView(state: GameState, member: StaffMember): ExpertView | null {
  if (member.role !== 'trader' || !isFeatureOn('industryExperts')) return null
  const { assignment } = member
  const depth = getDepth(member)
  const isExpert = assignment.scope === 'sector' && getKnownShare(state, member.id, assignment.sector) >= EXPERT_FROM
  return {
    field: isExpert ? assignment.sector : null,
    moreMoney: getExpertBook(state, member) - 1,
    nature: NATURES.find(({ from }) => depth >= from)?.text ?? NATURES[2].text,
  }
}
