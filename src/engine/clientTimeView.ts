import type { GameState, StaffMember } from '../types/game'
import type { AttentionView, BackedView } from './backingView'
import { canServe, findJobOf, hasClients } from './clients'
import { getClientAttention, getClientManager, getClientParts, MEETING } from './clientTime'
import { CLIENT_REASONS, MEET_REASONS } from './clientTimeStage'
import { canDo } from './staffTasks'

/** What a client manager does with their time, in words and numbers. Everything here only reads. */

/** For the card of a client manager. Null for everybody else, and while a better colleague has the post. */
export function getClientTimeView(state: GameState, member: StaffMember): AttentionView | null {
  if (!canDo(member, 'findClients')) return null
  const manager = getClientManager(state)
  const parts = getClientParts(state, member)
  if (!parts || (manager && manager.id !== member.id)) return null
  const attention = getClientAttention(member)
  const clients = state.clients.jobs
    .flatMap((job): BackedView[] => {
      const part = parts[job.accountId]
      if (!part) return []
      const patience = Math.round((job.patience ?? 0) * 100)
      return [
        {
          id: job.accountId,
          name: job.name,
          units: part.units,
          reason: [CLIENT_REASONS[part.reason], patience > 0 && `Asks for ${patience}% less`].filter(Boolean).join('. ') || null,
          limit: null,
          help: null,
          isAway: false,
        },
      ]
    })
    .sort((a, b) => b.units - a.units)
  const meeting = parts[MEETING]
  const given = Object.values(parts).reduce((sum, { units }) => sum + units, 0)
  return {
    termId: 'clientTime',
    attention,
    free: Math.max(0, attention - given),
    isAway: !manager,
    traders: [
      ...clients,
      {
        id: MEETING,
        name: 'Meeting new people',
        units: meeting?.units ?? 0,
        reason: meeting ? (MEET_REASONS[meeting.reason] ?? null) : null,
        limit: null,
        help: null,
        isAway: false,
      },
    ],
  }
}

/** Who may be sent to clients by the client manager. */
export interface ServersView {
  manager: string
  traders: { id: string; name: string; serves: boolean; isOnJob: boolean }[]
}

/** Null without a client manager in the firm, also one who is away. */
export function getServersView(state: GameState): ServersView | null {
  const manager = getClientManager(state) ?? state.staff.find((member) => canDo(member, 'findClients'))
  if (!manager || !hasClients(state)) return null
  return {
    manager: manager.name,
    traders: state.staff
      .filter((member) => canServe(member) || findJobOf(state, member.id))
      .map((member) => ({
        id: member.id,
        name: member.name,
        serves: member.mandate.serves === true,
        isOnJob: findJobOf(state, member.id) !== undefined,
      })),
  }
}
