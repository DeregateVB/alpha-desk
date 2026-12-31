import { RANK_ROUNDS, TEAM_SPEND_CHOICES, TEAM_LOG_LENGTH, TEAM_MOST_SHARE, TEAM_USUAL_SHARE } from '../../data/config'
import { TEAM_EVENTS, TEAM_PLACES_BY_ID } from '../../data/teams'
import type { Accounts, GameState, RankingState, Team, TeamEvent, TeamEventKind, TeamHiring, TeamOffer, TeamRound, TeamScore, TeamsState } from '../../types/game'
import { FIRM_ID, getTeamAccountId, isTeamAccount } from '../accounts'
import { getAccountWorth } from '../worth'
import { hydrateMind } from './people'
import { complete, toNumber, toRecord } from './raw'

/** Extra teams and their stories. */

const toList = (raw: unknown): unknown[] => (Array.isArray(raw) ? raw : [])

function hydrateEvent(raw: unknown): TeamEvent[] {
  const { tick, kind, name, other, reason } = toRecord(raw)
  if (typeof kind !== 'string' || !Object.hasOwn(TEAM_EVENTS, kind) || typeof name !== 'string') return []
  return [complete<TeamEvent>({
    tick: toNumber(tick, 0, 0),
    kind: kind as TeamEventKind,
    name,
    other: typeof other === 'string' ? other : undefined,
    reason: typeof reason === 'string' ? reason : undefined,
  })]
}

/** Undefined if there is nothing in it that this version knows. */
function hydrateHiring(raw: unknown, seats: number): TeamHiring | undefined {
  const { isByPlayer, spendShare, mostPeople } = toRecord(raw)
  const hiring: TeamHiring = {
    ...(isByPlayer === true && { isByPlayer }),
    ...(typeof spendShare === 'number' && TEAM_SPEND_CHOICES.includes(spendShare) && { spendShare }),
    ...(typeof mostPeople === 'number' && Number.isInteger(mostPeople) && mostPeople >= 1 && mostPeople < seats && { mostPeople }),
  }
  return Object.keys(hiring).length > 0 ? hiring : undefined
}

/** A team whose place or money is gone is dropped, and `returnFromTeams` brings back what it had. */
export function hydrateTeams(raw: unknown, tick: number, fresh: TeamsState, accounts: Accounts): TeamsState {
  const saved = toRecord(raw)
  const list = new Map<number, Team>()
  for (const entry of toList(saved.list).map(toRecord)) {
    const id = Math.floor(toNumber(entry.id, 0, 0))
    const accountId = getTeamAccountId(id)
    const { placeId } = entry
    if (id < 1 || typeof placeId !== 'string' || !TEAM_PLACES_BY_ID.has(placeId) || !Object.hasOwn(accounts, accountId)) continue
    const hiring = hydrateHiring(entry.hiring, TEAM_PLACES_BY_ID.get(placeId)?.seats ?? 0)
    list.set(id, {
      id,
      accountId,
      placeId,
      openedTick: Math.min(tick, toNumber(entry.openedTick, tick, 0)),
      chiefId: typeof entry.chiefId === 'string' ? entry.chiefId : null,
      mind: hydrateMind(toRecord(entry.mind)),
      share: Math.min(TEAM_MOST_SHARE, toNumber(entry.share, TEAM_USUAL_SHARE, 0)),
      ...(hiring && { hiring }),
      given: toNumber(entry.given, 0),
      bestProfit: toNumber(entry.bestProfit, 0, 0),
      paidToChief: toNumber(entry.paidToChief, 0, 0),
      nextTick: toNumber(entry.nextTick, tick, 0),
      offers: toList(entry.offers).flatMap((offer): TeamOffer[] => {
        const { staffId, untilTick, pull } = toRecord(offer)
        return typeof staffId === 'string' ? [{ staffId, untilTick: toNumber(untilTick, tick, 0), pull: toNumber(pull, 0.5, 0) }] : []
      }),
      starIds: toList(entry.starIds).filter((star): star is string => typeof star === 'string'),
      log: toList(entry.log).flatMap(hydrateEvent).slice(0, TEAM_LOG_LENGTH),
    })
  }
  const lastId = Math.max(0, ...list.keys())
  return {
    rngState: toNumber(saved.rngState, fresh.rngState) >>> 0,
    // Without the counter, the tick is a number that nobody can have reached.
    nextId: Math.floor(Math.max(lastId + 1, toNumber(saved.nextId, tick + 1, 1))),
    list: [...list.values()],
  }
}

const hydrateRounds = (raw: unknown): TeamRound[] =>
  toList(raw).map(toRecord).slice(0, RANK_ROUNDS).map(({ earned, people, best }) => ({
    earned: toNumber(earned, 0),
    people: toNumber(people, 0, 0),
    best: typeof best === 'string' ? best : null,
  }))

/** Only for teams that still exist. */
export function hydrateRanking(raw: unknown, accounts: Accounts): RankingState {
  const saved = toRecord(raw)
  const toOrder = (order: unknown) => toList(order).filter((id): id is string => typeof id === 'string' && Object.hasOwn(accounts, id))
  const scores: Record<string, TeamScore> = {}
  for (const [id, score] of Object.entries(toRecord(saved.scores))) {
    if (!Object.hasOwn(accounts, id)) continue
    const { startGain, peopleDays, days, brought, rounds, wins } = toRecord(score)
    scores[id] = {
      startGain: toNumber(startGain, 0),
      peopleDays: toNumber(peopleDays, 0, 0),
      days: toNumber(days, 0, 0),
      brought: Object.fromEntries(Object.entries(toRecord(brought)).map(([person, amount]) => [person, toNumber(amount, 0)])),
      rounds: hydrateRounds(rounds),
      wins: toNumber(wins, 0, 0),
    }
  }
  return { endsTick: toNumber(saved.endsTick, 0, 0), order: toOrder(saved.order), before: toOrder(saved.before), scores }
}

/** The money and the people of a team that is gone belong to the firm again. */
export function returnFromTeams(state: GameState): GameState {
  const running = new Set(state.teams.list.map(({ accountId }) => accountId))
  const lost = Object.values(state.accounts).filter(({ id }) => isTeamAccount(id) && !running.has(id))
  if (lost.length === 0) return state
  const isLost = (id: string) => lost.some((account) => account.id === id)
  const { firm } = state.accounts
  const accounts: Accounts = { ...state.accounts, firm: { ...firm, cash: firm.cash + lost.reduce((sum, account) => sum + getAccountWorth(state, account), 0) } }
  for (const { id } of lost) delete accounts[id]
  return {
    ...state,
    accounts,
    staff: state.staff.map((member) => (isLost(member.accountId) ? { ...member, accountId: FIRM_ID } : member)),
    desk: { ...state.desk, positions: state.desk.positions.filter(({ accountId }) => !isLost(accountId)) },
  }
}
