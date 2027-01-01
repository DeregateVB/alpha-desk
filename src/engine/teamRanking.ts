import { RANK_LEAD, RANK_ROUND_DAYS, RANK_ROUNDS, TICKS_PER_DAY, TICKS_PER_SECOND } from '../data/config'
import { TEAM_JOBS } from '../data/teams'
import type { AccountId, GameState, RankingState, StaffMember, StaffRole, TeamRound, TeamScore } from '../types/game'
import { FIRM_ID } from './accounts'
import { getDepotPoint } from './depot'
import { record } from './journal'
import { getTradeResult } from './staffReports'
import { isFeatureOn } from './switches'
import { getAccountName } from './teams'

/**
 * Which team does best, by the same rule for all: what its shares earned for each trader and
 * analyst. For each dollar would be unfair, because the cash that the firm saves for a building
 * would count against the main team. Wages and rent are left out, because the main team also pays
 * for the office. It only watches. Nobody in the game decides anything by it.
 */

export const createRanking = (): RankingState => ({ endsTick: 0, order: [], before: [], scores: {} })

const RANKED_ROLES: ReadonlySet<StaffRole> = new Set(TEAM_JOBS.map(({ role }) => role))

/** Everybody who takes part. Another kind of team is one more entry. */
const getRanked = ({ teams }: Pick<GameState, 'teams'>): AccountId[] => [FIRM_ID, ...teams.list.map(({ accountId }) => accountId)]

const getPeople = ({ staff }: Pick<GameState, 'staff'>, accountId: AccountId): StaffMember[] =>
  staff.filter((member) => member.accountId === accountId)

const startRound = (state: GameState, id: AccountId, rounds: TeamRound[] = [], wins = 0): TeamScore => ({
  startGain: getDepotPoint(state, id)[2],
  peopleDays: 0,
  days: 0,
  brought: Object.fromEntries(getPeople(state, id).map((member) => [member.id, getTradeResult(state, member)])),
  rounds,
  wins,
})

/** Whoever has another job there works for all teams. */
const countDay = (state: GameState, id: AccountId, score: TeamScore): TeamScore => ({
  ...score,
  days: score.days + 1,
  peopleDays: score.peopleDays + getPeople(state, id).filter(({ role }) => RANKED_ROLES.has(role)).length,
})

/** The round so far. */
function readRound(state: GameState, id: AccountId, { startGain, peopleDays, days, brought }: TeamScore): TeamRound {
  let best: { name: string; amount: number } | null = null
  for (const member of getPeople(state, id)) {
    const before = brought[member.id]
    // Whoever came in the middle of a round counts from the next one on.
    const amount = before === undefined ? 0 : getTradeResult(state, member) - before
    if (amount > (best?.amount ?? 0)) best = { name: member.name, amount }
  }
  return { earned: getDepotPoint(state, id)[2] - startGain, people: days > 0 ? peopleDays / days : 0, best: best?.name ?? null }
}

/** What a team earned for each of its people in a usual round. Null before its first full round. */
export function getRoundGain({ rounds }: Pick<TeamScore, 'rounds'>): number | null {
  const counted = rounds.filter(({ people }) => people > 0)
  return counted.length === 0 ? null : counted.reduce((sum, { earned, people }) => sum + earned / people, 0) / counted.length
}

/** The order from before, in which a team only passes another one with a clear lead. Teams without a result come last. */
export function sortTeams(ids: readonly AccountId[], last: readonly AccountId[], gainOf: (id: AccountId) => number | null): AccountId[] {
  const places = new Map(last.map((id, place) => [id, place]))
  const order = [...ids].sort((a, b) => (places.get(a) ?? ids.length) - (places.get(b) ?? ids.length))
  const isAhead = (id: AccountId, other: AccountId): boolean => {
    const [gain, rest] = [gainOf(id), gainOf(other)]
    if (gain === null || rest === null) return gain !== null
    return gain - rest > (places.has(id) && places.has(other) ? RANK_LEAD * Math.max(Math.abs(gain), Math.abs(rest)) : 0)
  }
  for (let i = 1; i < order.length; i++) {
    for (let j = i; j > 0; j--) {
      const [other, id] = [order[j - 1]!, order[j]!]
      if (!isAhead(id, other)) break
      order[j - 1] = id
      order[j] = other
    }
  }
  return order
}

/** Says who passed whom, and through whom. One piece of news each round is enough. */
function tellChange(state: GameState, before: readonly AccountId[], { order, scores }: RankingState): GameState {
  const stayed = before.filter((id) => order.includes(id))
  const now = order.filter((id) => stayed.includes(id))
  const place = now.findIndex((id, i) => id !== stayed[i])
  const [riser, passed] = [now[place], stayed[place]]
  if (riser === undefined || passed === undefined) return state
  const best = scores[riser]?.rounds[0]?.best
  const label = `${getAccountName(state, riser)} now does better than ${getAccountName(state, passed)}${best ? `. ${best} brought the most` : ''}`
  return record(state, { kind: 'teamRank', subjectId: riser, label })
}

function endRound(state: GameState, scores: Readonly<Record<AccountId, TeamScore>>): GameState {
  const { order: before } = state.ranking
  const done: Record<AccountId, TeamScore> = {}
  for (const [id, score] of Object.entries(scores)) {
    // Too short to say anything, so it goes on into the next round.
    done[id] = score.days < RANK_ROUND_DAYS / 2
      ? score
      : startRound(state, id, [readRound(state, id, score), ...score.rounds].slice(0, RANK_ROUNDS), score.wins)
  }
  const ids = Object.keys(done)
  const all = sortTeams(ids, before, (id) => getRoundGain(done[id]!))
  const order = all.filter((id) => getRoundGain(done[id]!) !== null)
  const first = order.length > 1 ? done[order[0]!] : undefined
  if (first) done[order[0]!] = { ...first, wins: first.wins + 1 }
  const ranking = { endsTick: state.tick + RANK_ROUND_DAYS * TICKS_PER_DAY, order, before, scores: done }
  return tellChange({ ...state, ranking }, before, ranking)
}

/** Once per market day, after the depot has counted it. */
export function rankTeams(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const { ranking } = state
  if (state.teams.list.length === 0 || !isFeatureOn('depot')) return ranking.endsTick === 0 ? state : { ...state, ranking: createRanking() }
  const scores = Object.fromEntries(
    getRanked(state).map((id) => {
      const known = ranking.scores[id]
      return [id, known ? countDay(state, id, known) : startRound(state, id)]
    }),
  )
  if (ranking.endsTick === 0) return { ...state, ranking: { ...ranking, endsTick: state.tick + RANK_ROUND_DAYS * TICKS_PER_DAY, scores } }
  return state.tick < ranking.endsTick ? { ...state, ranking: { ...ranking, scores } } : endRound(state, scores)
}

// The page ----------------------------------------------------------------------------

export interface RankView {
  id: AccountId
  name: string
  isMain: boolean
  /** Null before its first full round. */
  place: number | null
  /** Places won in the last round. Below 0 it lost some. */
  moved: number
  /** Money that its shares earned per minute, all together and for each trader and analyst. */
  perMinute: number | null
  perPerson: number | null
  /** How close it is to the first one. 0 to 1. */
  share: number
  best: string | null
  wins: number
}

export interface RankingView {
  rows: RankView[]
  /** Days until the places are given out again. */
  daysLeft: number
}

const ROUND_MINUTES = (RANK_ROUND_DAYS * TICKS_PER_DAY) / TICKS_PER_SECOND / 60

/** Null while there is nothing to compare. */
export function getRankingView(state: GameState): RankingView | null {
  const { endsTick, order, before, scores } = state.ranking
  if (state.teams.list.length === 0 || endsTick === 0 || !isFeatureOn('teamRanking') || !isFeatureOn('depot')) return null
  const ids = getRanked(state).filter((id) => scores[id])
  const places = [...order.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.includes(id))]
  const most = Math.max(0, ...order.map((id) => (scores[id] ? (getRoundGain(scores[id]) ?? 0) : 0)))
  return {
    daysLeft: Math.max(0, Math.ceil((endsTick - state.tick) / TICKS_PER_DAY)),
    rows: places.flatMap((id, index): RankView[] => {
      const score = scores[id]
      if (!score) return []
      const gain = order.includes(id) ? getRoundGain(score) : null
      const { rounds, wins } = score
      return [{
        id,
        name: getAccountName(state, id),
        isMain: id === FIRM_ID,
        place: gain === null ? null : index + 1,
        moved: gain === null || !before.includes(id) ? 0 : before.indexOf(id) - index,
        perMinute: gain === null ? null : rounds.reduce((sum, { earned }) => sum + earned, 0) / rounds.length / ROUND_MINUTES,
        perPerson: gain === null ? null : gain / ROUND_MINUTES,
        share: most > 0 ? Math.max(0, gain ?? 0) / most : 0,
        best: rounds[0]?.best ?? null,
        wins,
      }]
    }),
  }
}
