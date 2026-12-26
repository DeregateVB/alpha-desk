import { EXPERT_BOOK_CLIMATE, EXPERT_FIRST_FEELING, EXPERT_FROM, EXPERT_NATURE, EXPERT_PATIENCE, EXPERT_WIDE, FOCUS_FORESIGHT_DAYS } from '../data/config'
import { SECTORS } from '../data/sectors'
import type { GameState, StaffAssignment, StaffMember } from '../types/game'
import { getClimate } from './fieldClimate'
import { getKnownFields, getKnownShare } from './knowledge'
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

/** The industry that has always interested a trader most. It never changes, and differs from person to person. */
export function getFavourite({ id }: Pick<StaffMember, 'id'>): string {
  const pull = ({ id: sector }: { id: string }) => nextUniform(hashText(`likes:${id}:${sector}`)).value
  return SECTORS.reduce((most, sector) => (pull(sector) > pull(most) ? sector : most)).id
}

/** Up to 1: how much at home somebody feels with an assignment. Knowing a field counts, and at first what always interested them. */
export function getHome(state: GameState, member: StaffMember, assignment: StaffAssignment): number {
  if (getDepth(member) === 0) return 0
  // The whole market is the opposite of a home, which is what those who like variety look for.
  if (assignment.scope === 'macro') return -EXPERT_WIDE
  if (assignment.scope === 'ticker') return 0
  return Math.max(getKnownShare(state, member.id, assignment.sector), assignment.sector === getFavourite(member) ? EXPERT_FIRST_FEELING : 0)
}

/** How many days people think ahead when they ask themselves how well they would know a field. Whoever goes deep thinks of years. */
export const getForesight = (member: StaffMember): number =>
  FOCUS_FORESIGHT_DAYS * (1 + EXPERT_PATIENCE * Math.max(0, getDepth(member)))

/** How much more or less money somebody handles well in an industry that they know, by how it is doing. 1 for everybody else. */
export function getExpertBook(state: GameState, { id, role, assignment }: StaffMember, ahead = 0): number {
  if (role !== 'trader' || assignment.scope !== 'sector' || !isFeatureOn('industryExperts')) return 1
  return 1 + EXPERT_BOOK_CLIMATE * getClimate(state, assignment.sector) * getKnownShare(state, id, assignment.sector, ahead)
}

export interface ExpertView {
  /** What they are an expert in, even while they work on something else. Null for everybody else. */
  field: string | null
  isThere: boolean
  /** How much more money they handle now because they know the industry they work in, as a share. Below 0 in bad times. */
  moreMoney: number
  /** How that industry is doing. Null for those who don't work in one. */
  climate: string | null
  nature: string
}

const NATURES = [
  { from: 0.35, getText: (field: string) => `Wants to know one industry really well, and always liked ${field}` },
  { from: 0, getText: (field: string) => `Happy with one industry or many, and likes ${field} best` },
  { from: -1, getText: () => 'Likes a bit of everything' },
] as const

const CLIMATES = [
  { from: 0.5, text: 'far better than others' },
  { from: 0.15, text: 'better than others' },
  { from: -0.15, text: 'about as well as others' },
  { from: -0.5, text: 'worse than others' },
  { from: -1, text: 'far worse than others' },
] as const

export function getExpertView(state: GameState, member: StaffMember): ExpertView | null {
  if (member.role !== 'trader' || !isFeatureOn('industryExperts')) return null
  const { assignment } = member
  const [best] = getKnownFields(state, member)
  const field = best && best.share >= EXPERT_FROM ? best.field : null
  const sector = assignment.scope === 'sector' ? assignment.sector : null
  const climate = sector === null ? null : getClimate(state, sector)
  return {
    field,
    isThere: field !== null && field === sector,
    moreMoney: getExpertBook(state, member) - 1,
    climate: climate === null ? null : (CLIMATES.find(({ from }) => climate >= from)?.text ?? null),
    nature: NATURES.find(({ from }) => getDepth(member) >= from)?.getText(getFavourite(member)) ?? '',
  }
}
