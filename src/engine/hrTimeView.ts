import type { GameState, StaffMember } from '../types/game'
import type { AttentionView, BackedView } from './backingView'
import { getCareLesson, getHrAttention, getHrParts, SEARCHING } from './hrTime'
import { CARE_REASONS, SEARCH_REASONS } from './hrTimeStage'
import { getHrManager } from './insight'
import { isWorking } from './staffMember'
import { canDo } from './staffTasks'

/** What an HR manager does with their time, in words and numbers. Everything here only reads. */

/** For the card of an HR manager. Null for everybody else, and while a better colleague has the post. */
export function getHrTimeView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'inviteRecruits')) return null
  const manager = getHrManager(state)
  const parts = getHrParts(state, member)
  if (!parts || (manager && manager.id !== member.id)) return null
  const attention = getHrAttention(member)
  // A firm can have many people, so only those who get some of the time are in the list.
  const people = state.staff
    .flatMap((person): BackedView[] => {
      const part = parts[person.id]
      if (!part) return []
      return [
        {
          id: person.id,
          name: person.name,
          units: part.units,
          reason: CARE_REASONS[part.reason] ?? null,
          limit: null,
          help: getCareLesson(member, person, part.units),
          isAway: !isWorking(person),
        },
      ]
    })
    .sort((a, b) => b.units - a.units)
  const search = parts[SEARCHING]
  const given = Object.values(parts).reduce((sum, { units }) => sum + units, 0)
  return {
    termId: 'hrTime',
    attention,
    free: Math.max(0, attention - given),
    isAway: !manager,
    traders: [
      ...people,
      {
        id: SEARCHING,
        name: 'Looking for new people',
        units: search?.units ?? 0,
        reason: search ? (SEARCH_REASONS[search.reason] ?? null) : null,
        limit: null,
        help: null,
        isAway: false,
      },
    ],
  }
}

export interface CaredByView {
  manager: string
  /** How much faster they learn. */
  lesson: number
}

/** For the card of anybody. Null if the HR manager has no time for them. */
export function getCaredByView(state: GameState, member: StaffMember): CaredByView | null {
  const manager = getHrManager(state)
  const part = manager && getHrParts(state, manager)?.[member.id]
  return part ? { manager: manager.name, lesson: getCareLesson(manager, member, part.units) } : null
}
