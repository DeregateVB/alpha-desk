import type { GameState, StaffMember, StaffSupport } from '../types/game'
import type { AttentionView, BackedView } from './backingView'
import { getOfficeManager } from './housekeeping'
import { getOfficeAttention, getOfficeParts, getSupport } from './officeTime'
import { SUPPORT_REASONS } from './officeTimeStage'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'

/** Whom an office manager looks after, in words and numbers. Everything here only reads. */

const percent = (share: number): number => Math.round(share * 100)

/** Such as "works 4% better and tires 9% slower". */
export function describeSupport({ output, tiring }: StaffSupport): string {
  const better = percent(output - 1)
  const slower = percent(1 - tiring)
  return [
    ...(better > 0 ? [`works ${better}% better`] : []),
    ...(slower !== 0 ? [`tires ${Math.abs(slower)}% ${slower > 0 ? 'slower' : 'faster'}`] : []),
  ].join(' and ')
}

/** For the card of an office manager. Null for everybody else, and while a better colleague has the post. */
export function getOfficeTimeView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'runOffice')) return null
  const manager = getOfficeManager(state)
  const parts = getOfficeParts(state, member)
  if (!parts || (manager && manager.id !== member.id)) return null
  const attention = getOfficeAttention(member)
  // A firm can have many people, so only those who get some of the time are in the list.
  const traders = state.staff
    .flatMap((person): BackedView[] => {
      const part = parts[person.id]
      if (!part) return []
      const effect = describeSupport(getSupport(member, part.units))
      return [
        {
          id: person.id,
          name: person.name,
          units: part.units,
          reason: [SUPPORT_REASONS[part.reason], effect && effect.charAt(0).toUpperCase() + effect.slice(1)].filter(Boolean).join('. ') || null,
          limit: null,
          help: null,
          isAway: !isWorking(person),
        },
      ]
    })
    .sort((a, b) => b.units - a.units)
  const given = Object.values(parts).reduce((sum, { units }) => sum + units, 0)
  return { termId: 'officeTime', attention, free: Math.max(0, attention - given), isAway: !manager, traders }
}

export interface SupportedByView {
  manager: string
  effect: string
}

/** For the card of anybody. Null if the office manager has no time for them. */
export function getSupportedByView(state: GameState, member: StaffMember): SupportedByView | null {
  const manager = getOfficeManager(state)
  if (!manager || !member.support || !getOfficeParts(state, manager)?.[member.id]) return null
  return { manager: manager.name, effect: describeSupport(member.support) }
}
