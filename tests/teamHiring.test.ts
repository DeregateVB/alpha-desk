import { expect, test } from 'vitest'
import { createTestPerson, startGame, withCash, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { TEAM_PLACES } from '../src/data/teams'
import { getAccount, getTeamAccountId } from '../src/engine/accounts'
import { hireToTeam, openTeam, reassignChief, setTeamHiring, type ActionResult } from '../src/engine/actions'
import { countSeatedStaff, getStaffSlots } from '../src/engine/office'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getChief, getSpendLimit, getTeamPeople, giveMoney } from '../src/engine/teams'
import { runTeams } from '../src/engine/teamStage'
import { getStory, getTeamsView } from '../src/engine/teamsView'
import type { GameState, Team } from '../src/types/game'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const PLACE = TEAM_PLACES[0]!
const person = (role: 'trader' | 'deskLeader', id: string) => ({ ...createTestPerson(role, 60), id, name: id })
/** A second desk with a chief, and a main office without a free seat. */
function open(): GameState {
  const crew = Array.from({ length: 12 }, (_, i) => person('trader', `main-${i}`))
  const firm = withStaff(withCash(startGame(5), 50_000_000), ...crew, person('deskLeader', 'chief'))
  return unwrap(openTeam({ ...firm, office: { ...firm.office, tierId: PLACE.fromOffice } }, PLACE.id, 'Second desk', 'chief'))
}
const getTeam = ({ teams }: GameState, index = 0): Team => teams.list[index]!
const findTrader = (state: GameState) => getJobSeekers(state).map((seeker) => seeker.person).filter(({ role }) => role === 'trader').sort((a, b) => b.hireCost - a.hireCost)[0]!
const runTeamDays = (state: GameState, days: number): GameState => {
  for (let day = 0; day < days; day++) state = runTeams({ ...state, tick: state.tick + TICKS_PER_DAY })
  return state
}
const total = (state: GameState) => Object.values(state.accounts).reduce((sum, { cash }) => sum + cash, 0)

test('somebody can be hired straight into a team while the main office is full', () => {
  const state = open()
  expect(countSeatedStaff(state)).toBe(getStaffSlots(state))
  const { id, hireCost } = findTrader(state)
  const next = unwrap(hireToTeam(state, id, 1))
  expect(next.staff.find((member) => member.id === id)?.accountId).toBe(getTeam(next).accountId)
  expect(countSeatedStaff(next)).toBe(countSeatedStaff(state))
  // The team had nothing, so the firm gave exactly the price, and that is written down.
  expect(total(state) - total(next)).toBeCloseTo(hireCost)
  expect(getTeam(next).given - getTeam(state).given).toBeCloseTo(hireCost)
  expect(next.companies).toBe(state.companies)
  expect(getTeam(next).log[0]?.kind).toBe('hired')
  // With its own money the team pays alone.
  const rich = giveMoney(state, getTeam(state), 1_000_000)
  expect(unwrap(hireToTeam(rich, id, 1)).accounts.firm.cash).toBe(rich.accounts.firm.cash)
  expect(hireToTeam(state, 'nobody', 1).ok).toBe(false)
  expect(hireToTeam(state, id, 9).ok).toBe(false)
  expect(hireToTeam(withCash(state, 0), id, 1).ok).toBe(false)
})

test('limits hold for the chief and for the player, and survive a reload', () => {
  const funded = giveMoney(open(), getTeam(open()), 5_000_000)
  const three = unwrap(setTeamHiring(funded, 1, { mostPeople: 3, spendShare: 0.25 }))
  expect(getSpendLimit(three, getTeam(three))).toBeGreaterThan(getSpendLimit(funded, getTeam(funded)) * 4)
  const later = runTeamDays(three, 3000)
  expect(getTeamPeople(later, getTeam(later))).toHaveLength(3)
  expect(getTeamPeople(runTeamDays(funded, 3000), getTeam(funded)).length).toBeGreaterThan(3)
  expect(hireToTeam(later, findTrader(later).id, 1).ok).toBe(false)
  expect(migrateSave(JSON.parse(JSON.stringify(three)))!.teams).toEqual(three.teams)
  expect(getTeam(unwrap(setTeamHiring(three, 1, {})))).toEqual(getTeam(funded))
  expect(setTeamHiring(funded, 1, { mostPeople: 99 }).ok).toBe(false)
  expect(setTeamHiring(funded, 1, { spendShare: 0.9 }).ok).toBe(false)
})

test('if only the player hires, the chief neither fills nor changes seats', () => {
  const funded = giveMoney(open(), getTeam(open()), 5_000_000)
  const byPlayer = unwrap(setTeamHiring(funded, 1, { isByPlayer: true }))
  const { id } = findTrader(byPlayer)
  const later = runTeamDays(unwrap(hireToTeam(byPlayer, id, 1)), 3000)
  expect(getTeamPeople(later, getTeam(later)).filter((member) => member.id !== id && member.id !== 'chief')).toEqual([])
  expect(getTeam(later).log.some(({ kind }) => kind === 'joined' || kind === 'replaced')).toBe(false)
})

test('a chief goes back to the main team if there is a seat, and two chiefs change places', () => {
  const state = open()
  expect(reassignChief(state, 1, null).ok).toBe(false)
  const free = { ...state, staff: state.staff.filter(({ id }) => id !== 'main-0') }
  const back = unwrap(reassignChief(free, 1, null))
  expect(getChief(back, getTeam(back))).toBeUndefined()
  expect(back.staff.find(({ id }) => id === 'chief')?.accountId).toBe('firm')

  // There is only one place yet, so the second team is put in by hand.
  const accountId = getTeamAccountId(2)
  const two: GameState = {
    ...state,
    accounts: { ...state.accounts, [accountId]: { ...getAccount(state, getTeam(state).accountId)!, id: accountId, name: 'Third desk' } },
    staff: [...state.staff, { ...person('deskLeader', 'other'), accountId }],
    teams: { ...state.teams, nextId: 3, list: [...state.teams.list, { ...getTeam(state), id: 2, accountId, chiefId: 'other' }] },
  }
  const swapped = unwrap(reassignChief(two, 1, 2))
  expect(getChief(swapped, getTeam(swapped, 0))?.id).toBe('other')
  expect(getChief(swapped, getTeam(swapped, 1))?.id).toBe('chief')
  expect(swapped.staff).toHaveLength(two.staff.length)
  const alone = { ...two, staff: two.staff.filter(({ id }) => id !== 'other') }
  expect(getChief(unwrap(reassignChief(alone, 1, 2)), getTeam(alone, 1))).toBeUndefined()
  expect(getTeamsView(two).teams[0]?.chiefMoves).toHaveLength(2)
})

test('several things of the same kind are one line, and each keeps its reason', () => {
  const day = TICKS_PER_DAY
  const story = getStory(
    [
      { tick: 2000 * day, kind: 'joined', name: 'C', reason: 'Good' },
      { tick: 1990 * day, kind: 'chief', name: 'X' },
      { tick: 1980 * day, kind: 'joined', name: 'B', reason: 'Cheap' },
      { tick: 10 * day, kind: 'joined', name: 'A' },
    ],
    2000 * day,
  )
  expect(story).toHaveLength(3)
  expect(story[0]).toMatchObject({ text: '2 people join the team', daysAgo: 0 })
  expect(story[0]!.parts.map(({ reason }) => reason)).toEqual(['Good', 'Cheap'])
  expect(story[2]!.parts).toEqual([])
})
