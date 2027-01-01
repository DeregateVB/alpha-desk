import { PROMOTABLE_ARCHETYPE, PROMOTION_RAISE, PROMOTIONS, type PromotionDefinition } from '../data/promotions'
import { ARCHETYPES_BY_ID, SKILL_LABELS } from '../data/staff'
import type { StaffMember } from '../types/game'
import { FIRM_ID } from './accounts'
import { isFeatureOn } from './switches'

/** Interns who have earned another way to trade. The player chooses, see `actions/staff.ts`. */

export const canBePromoted = ({ archetypeId, accountId }: Pick<StaffMember, 'archetypeId' | 'accountId'>): boolean =>
  archetypeId === PROMOTABLE_ARCHETYPE && accountId === FIRM_ID && isFeatureOn('promotions')

/** What is still missing, in words. Empty when the gate is met. */
export function getMissing(member: Pick<StaffMember, 'level' | 'skills' | 'record'>, { level, skill, min, goodTrades = 0 }: PromotionDefinition): string[] {
  return [
    member.level < level && `level ${level}`,
    (member.skills[skill] ?? 0) < min && `${SKILL_LABELS[skill].toLowerCase()} ${min}`,
    member.record.goodTrades < goodTrades && `${goodTrades} good trades`,
  ].filter((part): part is string => !!part)
}

export interface PromotionView {
  to: string
  name: string
  description: string
  missing: string[]
  /** The wage a minute afterwards, as a factor. */
  raise: number
}

/** Every way that is open to them, the ready ones first. Null for whoever is past that. */
export function getPromotions(member: StaffMember): PromotionView[] | null {
  if (!canBePromoted(member)) return null
  return PROMOTIONS.map((gate) => {
    const type = ARCHETYPES_BY_ID.get(gate.to)
    return { to: gate.to, name: type?.name ?? gate.to, description: type?.description ?? '', missing: getMissing(member, gate), raise: PROMOTION_RAISE }
  }).sort((a, b) => a.missing.length - b.missing.length)
}
