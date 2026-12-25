import { expect, it } from 'vitest'
import { withTeam } from '../balance/scenarios/extraTeam'
import { createAt } from '../balance/stations'
import { RANK_ROUND_DAYS, TICKS_PER_DAY } from '../src/data/config'
import { closeTeam } from '../src/engine/actions'
import { getDepotAccounts, getLots } from '../src/engine/depot'
import { migrateSave } from '../src/engine/save'
import { getDepotCurve, getDepotEntries, getDepotOptions, getDepotSummary } from '../src/engine/selectors'
import { getRankingView, rankTeams, sortTeams } from '../src/engine/teamRanking'
import { getTabs } from '../src/engine/worlds'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const before = createAt(50)(3)
const later = runDays(withTeam(before, 60, 1800), 30)
const TEAM = later.teams.list[0]!.accountId

/** Only the ranking goes on, until a round is over. */
function endRound(state: GameState, change: (state: GameState) => GameState = (s) => s): GameState {
  let next = state
  for (let day = 0; day <= RANK_ROUND_DAYS; day++) next = rankTeams({ ...next, tick: next.tick + TICKS_PER_DAY })
  return change(next)
}
/** As if the shares of an account had earned more. */
const earn = (state: GameState, id: string, amount: number): GameState => {
  const record = state.depot[id]!
  return { ...state, depot: { ...state.depot, [id]: { ...record, earned: record.earned + amount } } }
}
const ranks = (state: GameState) => getRankingView(state)!.rows.map(({ id }) => id)

it('needs a second team', () => {
  expect(getRankingView(runDays(before, 2))).toBeNull()
  expect(getRankingView(later)?.rows.every(({ place }) => place === null)).toBe(true)
})

it('tells once when a team passes another one, and forgets a closed team', () => {
  const start = rankTeams({ ...later, tick: later.tick + (TICKS_PER_DAY - (later.tick % TICKS_PER_DAY)) })
  const first = endRound(earn(start, 'firm', 5_000_000))
  expect(ranks(first)).toEqual(['firm', TEAM])
  expect(getRankingView(first)?.rows[0]?.wins).toBe(1)
  expect(first.journal.some(({ kind }) => kind === 'teamRank')).toBe(false)
  const second = endRound(earn(first, TEAM, 50_000_000))
  expect(ranks(second)).toEqual([TEAM, 'firm'])
  expect(getRankingView(second)?.rows[0]?.moved).toBe(1)
  expect(second.journal.filter(({ kind }) => kind === 'teamRank')).toHaveLength(1)
  expect(migrateSave(JSON.parse(JSON.stringify(second)))?.ranking).toEqual(second.ranking)
  const closed = closeTeam(second, later.teams.list[0]!.id)
  if (!closed.ok) throw new Error(closed.error)
  expect(rankTeams({ ...closed.state, tick: closed.state.tick + TICKS_PER_DAY }).ranking.endsTick).toBe(0)
})

it('changes places only with a clear lead', () => {
  const sort = (a: number | null, b: number | null) => sortTeams(['a', 'b'], ['a', 'b'], (id) => (id === 'a' ? a : b)).join('')
  expect(sort(1, 1.01)).toBe('ab')
  expect(sort(1, 1.2)).toBe('ba')
  expect(sort(-1, -0.5)).toBe('ba')
  expect(sort(null, -1)).toBe('ba')
})

it('shows the shares of all teams in the depot, and by team', () => {
  expect(getDepotOptions(later).slice(0, 3).map(({ name }) => name)).toEqual(['All teams', 'Main team', 'Second desk'])
  const all = [...getLots(later, 'firm'), ...getLots(later, TEAM)].reduce((sum, { worth }) => sum + worth, 0)
  expect(getDepotSummary(later).worth).toBeCloseTo(all, 2)
  const teams = getDepotEntries(later, 'all-teams', 'teams')
  expect(teams.map(({ id }) => id).sort()).toEqual(['firm', TEAM])
  expect(teams.reduce((sum, { worth }) => sum + worth, 0)).toBeCloseTo(all, 2)
  const keys = getDepotEntries(later, 'all-teams', 'stocks').flatMap(({ lots }) => lots.map(({ key }) => key))
  expect(new Set(keys).size).toBe(keys.length)
  const [curve, ...parts] = ['all-teams', 'firm', TEAM].map((id) => getDepotCurve(later, id, 'minutes'))
  expect(curve?.points.at(-1)?.worth).toBeCloseTo(parts.reduce((sum, part) => sum + (part?.points.at(-1)?.worth ?? 0), 0), 0)
  expect(getDepotAccounts(before)).toHaveLength(1)
  const pages = (state: GameState) => getTabs('firm', state).flatMap((tab) => (tab.id === 'depot' ? [tab] : []))
  expect(pages(later)).toHaveLength(1)
})
