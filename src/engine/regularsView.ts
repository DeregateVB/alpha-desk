import { TICKS_PER_DAY } from '../data/config'
import { CLIENT_TYPES_BY_ID } from '../data/clients'
import { CLIENT_RANKS } from '../data/regulars'
import type { ClientPlan, GameState, KnownClient } from '../types/game'
import { FIRM_ID, getEmployer } from './accounts'
import { getPromiseViews, getTraderView, type ClientTraderView, type PromiseView } from './clientsView'
import { getCircleRoom, getClientMind, getNextMoney, getNextOffer, getPlannedTrader, isHere } from './regulars'
import { canDo } from './staffTasks'

/** Derived values for clients who come back. Only reads. */

export interface KnownView {
  id: number
  name: string
  kind: string
  sector: string | null
  nature: { name: string; description: string } | null
  /** A word for how much they trust the firm, such as "Regular", and the trust itself, 0 to 1. */
  rank: string
  trust: number
  friendOf: string | null
  /** What they would bring now, and what they would bring if somebody could handle it. */
  money: number
  wanted: number
  jobs: number
  earned: number
  isHere: boolean
  backInDays: number
  /** Where their money is instead. Null if it waits for the firm. */
  elsewhere: string | null
  plan: ClientPlan
  /** Who will go. Null if nobody goes by themselves. */
  planned: string | null
  promises: PromiseView[]
  /** Everyone who could go next time, also those who are busy now. */
  traders: ClientTraderView[]
  history: { key: string; daysAgo: number; staffName: string; gain: number; pay: number; isThanked: boolean }[]
}

export interface CircleView {
  room: number
  clients: KnownView[]
}

const ELSEWHERE: Readonly<Record<string, string>> = {
  index: 'The index fund did better, so their money is there for now.',
  bank: 'A bank looks safer to them than what you made of their money.',
}

function getKnownView(state: GameState, known: KnownClient): KnownView[] {
  const type = CLIENT_TYPES_BY_ID.get(known.typeId)
  if (!type) return []
  const { tick } = state
  const { id, name, sector, trust, jobs, earned, plan } = known
  const { nature } = getClientMind(state, id)
  const next = getNextOffer(state, known)
  return [
    {
      id,
      name,
      kind: type.name,
      sector,
      nature: nature ? { name: nature.name, description: nature.description } : null,
      rank: CLIENT_RANKS.findLast(({ from }) => trust >= from)?.name ?? '',
      trust,
      friendOf: known.friendOf ?? null,
      money: next.money,
      wanted: getNextMoney(state, known).wanted,
      jobs,
      earned,
      isHere: isHere(state, known),
      backInDays: Math.max(0, Math.ceil((known.nextTick - tick) / TICKS_PER_DAY)),
      elsewhere: known.elsewhere === undefined ? null : (ELSEWHERE[known.elsewhere] ?? 'Their money is somewhere else for now.'),
      plan,
      planned: getPlannedTrader(state, known)?.name ?? null,
      promises: getPromiseViews(state, next),
      traders: state.staff
        .filter((member) => canDo(member, 'trade') && getEmployer(member.accountId) === FIRM_ID)
        .map((member) => getTraderView(state, member, next)),
      history: known.history.map(({ tick: at, staffName, gain, pay, isThanked }, i) => ({
        key: `${at}-${i}`,
        daysAgo: Math.floor((tick - at) / TICKS_PER_DAY),
        staffName,
        gain,
        pay,
        isThanked: isThanked === true,
      })),
    },
  ]
}

/** Whoever trusts the firm most comes first. */
export const getCircleView = (state: GameState): CircleView => ({
  room: getCircleRoom(state),
  clients: [...state.clients.known].sort((a, b) => b.trust - a.trust).flatMap((known) => getKnownView(state, known)),
})
