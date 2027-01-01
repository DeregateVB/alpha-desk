import { TICKS_PER_DAY } from '../../src/data/config'
import { TEAM_PLACES } from '../../src/data/teams'
import { openTeam } from '../../src/engine/actions'
import { getBestSkill, getTeamPeople, getTeamProfit } from '../../src/engine/teams'
import { runTeams } from '../../src/engine/teamStage'
import { getTraderBudget } from '../../src/engine/desk'
import { hashText } from '../../src/engine/rng'
import { getEffectiveness } from '../../src/engine/staffMember'
import { canDo } from '../../src/engine/staffTasks'
import type { GameState, StaffMember, Team } from '../../src/types/game'
import { beats } from '../checks'
import { createTestPerson, unwrap, withStaff } from '../setups'
import { createAt } from '../stations'
import { getTestPlayer } from '../testPlayers'
import type { Measure, Scenario, Variant } from '../types'

/** Long enough for a chief to fill the seats and to look at everybody a few times. */
const DAYS_BEFORE = 3 * 3600
const CHIEFS = [
  { id: 'weak', name: 'weak chief', skill: 25 },
  { id: 'usual', name: 'usual chief', skill: 55 },
  { id: 'great', name: 'great chief', skill: 90 },
]

/** Nobody takes the same course twice. */
const finishCourse = ({ study, ...member }: StaffMember): StaffMember =>
  study ? { ...member, courses: [...(member.courses ?? []), study.courseId] } : member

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
    next = done.staff === next.staff ? done : { ...done, staff: done.staff.map((member) => finishCourse(member)) }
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

/** Luck hardly changes this one, so it shows small differences with few games. */
export const teamHandled: Measure = {
  id: 'handled',
  label: 'Money they handle well × skill',
  format: money,
  start: () => ({
    read: (state) => {
      const [team] = state.teams.list
      const traders = team ? getTeamPeople(state, team).filter((member) => canDo(member, 'trade')) : []
      return team ? traders.reduce((sum, member) => sum + getTraderBudget(state, member).handles * getEffectiveness(member), 0) : null
    },
  }),
}

const readProfit = (state: GameState, team: Team | undefined): number =>
  team ? getTeamProfit(state, team) + team.paidToChief : 0
export const teamGain: Measure = {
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

/** Every seed has other people to pick from. */
const createFirm = (hours: number, skill: number) => (seed: number): GameState => {
  const state = createAt(hours)(seed)
  return withTeam({ ...state, teams: { ...state.teams, rngState: hashText(`teams-${seed}`) } }, skill, DAYS_BEFORE)
}

/** The people that this chief picked, once they have learned all that they ever can. */
const GROWN_LEVEL = 60
function growUp(state: GameState): GameState {
  const crew = new Set(state.teams.list.flatMap((team) => getTeamPeople(state, team).filter(({ id }) => id !== team.chiefId)).map(({ id }) => id))
  const grow = (member: StaffMember): StaffMember => {
    const best = member.potential?.limit ?? getBestSkill(member)
    return { ...member, level: GROWN_LEVEL, skills: Object.fromEntries(Object.keys(member.skills).map((skill) => [skill, best])) }
  }
  return { ...state, staff: state.staff.map((member) => (crew.has(member.id) ? grow(member) : member)) }
}

const { play } = getTestPlayer('min-maxer')
const variants = CHIEFS.flatMap(({ id, name, skill }): Variant[] => [
  { id: `50-${id}`, label: `After 50 hours, ${name}, new people`, create: createFirm(50, skill), player: play },
  { id: `100-${id}`, label: `After 100 hours, ${name}, new people`, create: createFirm(100, skill), player: play },
  { id: `grown-${id}`, label: `After 100 hours, ${name}, people grown up`, create: (seed) => growUp(createFirm(100, skill)(seed)), player: play },
])

function find(id: string): Variant {
  const variant = variants.find((v) => v.id === id)
  if (!variant) throw new Error(`No variant ${id}`)
  return variant
}

export const extraTeam: Scenario = {
  id: 'extra-team',
  question: 'What does an extra team bring, and how much does its chief matter?',
  setup: 'Firms from `balance/stations/` with a team that was put together during three hours. New people have learned nothing on the job yet, and grown up ones all that they can. The price of the place is not counted.',
  years: 1,
  games: 8,
  variants,
  measures: [teamGain, teamHandled, crewSize, crewSkill, crewLimit],
  checks: [
    beats(find('100-great'), find('100-weak'), crewLimit, 0, 'A great chief finds better people than a weak one'),
    beats(find('grown-great'), find('grown-weak'), teamHandled, 0, 'Once they have grown up, they do more with the money'),
  ],
}
