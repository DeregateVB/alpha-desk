import { TICKS_PER_DAY } from '../../src/data/config'
import { TEAM_PLACES } from '../../src/data/teams'
import { openTeam } from '../../src/engine/actions'
import { getBestSkill, getTeamPeople, getTeamProfit } from '../../src/engine/teams'
import { runTeams } from '../../src/engine/teamStage'
import { getFirmWorth } from '../../src/engine/worth'
import type { GameState, StaffMember, Team } from '../../src/types/game'
import { beats } from '../checks'
import { worstFall } from '../measures'
import { createTestPerson, unwrap, withStaff } from '../setups'
import { createAt } from '../stations'
import { getTestPlayer } from '../testPlayers'
import type { Measure, Scenario, Variant } from '../types'

/** Long enough for a chief to fill the seats and to look at everybody a few times. */
const DAYS_BEFORE = 3 * 3600
const CHIEFS = [
  { id: 'weak', name: 'weak chief', skill: 25 },
  { id: 'usual', name: 'usual chief', skill: 50 },
  { id: 'great', name: 'great chief', skill: 90 },
]

/** Only what the chief does goes on for a while, and then the whole game starts. Nobody has learned anything on the job yet. */
export function withTeam(state: GameState, skill: number, days: number): GameState {
  const [place] = TEAM_PLACES
  if (!place) throw new Error('There is no place for a team.')
  const { firm } = state.accounts
  const paid = { ...state, accounts: { ...state.accounts, firm: { ...firm, cash: firm.cash + place.cost } } }
  const chief = { ...createTestPerson('deskLeader', skill), id: 'test-chief', name: 'Chief', level: 15 }
  let next = unwrap(openTeam(withStaff(paid, chief), place.id, 'Second desk', chief.id))
  for (let day = 0; day < days; day++) {
    const done = runTeams({ ...next, tick: next.tick + TICKS_PER_DAY })
    // Courses take no time here, and teach nothing.
    next = done.staff === next.staff ? done : { ...done, staff: done.staff.map((member) => ({ ...member, study: undefined })) }
  }
  const list = next.teams.list.map((team) => ({ ...team, nextTick: state.tick, offers: [] }))
  return { ...next, tick: state.tick, teams: { ...next.teams, list } }
}

const money = (value: number): string => `$${Math.round(value).toLocaleString('en-US')}`
const points = (value: number): string => value.toFixed(1)
const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)
const perMinute = (amount: number, start: GameState, state: GameState): number =>
  (amount * TICKS_PER_DAY * 60) / (state.tick - start.tick)

/** Everyone but the chief. Null without a team. */
const ofCrew = (id: string, label: string, read: (crew: StaffMember[]) => number): Measure => ({
  id,
  label,
  format: points,
  start: () => ({
    read: (state) => {
      const [team] = state.teams.list
      return team ? read(getTeamPeople(state, team).filter((member) => member.id !== team.chiefId)) : null
    },
  }),
})
const crewSize = ofCrew('crewSize', 'People', (crew) => crew.length)
const crewSkill = ofCrew('crewSkill', 'Their best skill', (crew) => mean(crew.map(getBestSkill)))
const crewLimit = ofCrew('crewLimit', 'Most they can reach', (crew) => mean(crew.map(({ potential }) => potential?.limit ?? 0)))

/** The firm with its teams, because that is what the player owns. */
const firmGain: Measure = {
  id: 'firmGain',
  label: 'Firm earned per minute',
  format: money,
  start: (start) => ({ read: (state) => perMinute(getFirmWorth(state) - getFirmWorth(start), start, state) }),
}

const readProfit = (state: GameState, team: Team | undefined): number =>
  team ? getTeamProfit(state, team) + team.paidToChief : 0
const teamGain: Measure = {
  id: 'teamGain',
  label: 'Team earned per minute',
  format: money,
  start: (start) => ({
    read: (state) => {
      const [team] = state.teams.list
      return team ? perMinute(readProfit(state, team) - readProfit(start, start.teams.list[0]), start, state) : null
    },
  }),
}

const HOURS = [50, 100]
const { play } = getTestPlayer('min-maxer')
const variants = HOURS.flatMap((hours): Variant[] => [
  { id: `${hours}-none`, label: `${hours} h, no team`, create: createAt(hours), player: play },
  ...CHIEFS.map(({ id, name, skill }): Variant => ({
    id: `${hours}-${id}`,
    label: `${hours} h, ${name}`,
    create: (seed) => withTeam(createAt(hours)(seed), skill, DAYS_BEFORE),
    player: play,
  })),
])

function find(id: string): Variant {
  const variant = variants.find((v) => v.id === id)
  if (!variant) throw new Error(`No variant ${id}`)
  return variant
}

export const extraTeam: Scenario = {
  id: 'extra-team',
  question: 'What does an extra team bring, and how much does its chief matter?',
  setup: 'Firms from `balance/stations/` with a team that was put together during three hours. Its people have learned nothing on the job yet. The price of the place is not counted.',
  years: 3,
  games: 8,
  variants,
  measures: [firmGain, teamGain, crewSize, crewSkill, crewLimit, worstFall],
  checks: HOURS.flatMap((hours) => [
    beats(find(`${hours}-great`), find(`${hours}-weak`), crewLimit, 0, `After ${hours} hours a great chief finds better people than a weak one`),
    beats(find(`${hours}-great`), find(`${hours}-weak`), teamGain, 0, 'And the team earns more'),
  ]),
}
