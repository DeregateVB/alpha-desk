import { describe, expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { TEAM_PLACES } from '../src/data/teams'
import { getAccount, getMainStaff } from '../src/engine/accounts'
import { appointChief, closeTeam, giveToTeam, openTeam, setTeamShare, setTeamWish, takeFromTeam, type ActionResult } from '../src/engine/actions'
import { countSeatedStaff, getStaffSlots } from '../src/engine/office'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import { getChief, getSeats, getSpendLimit, getTeamPeople, giveMoney, isManaged } from '../src/engine/teams'
import { runTeams } from '../src/engine/teamStage'
import { getTeamsView } from '../src/engine/teamsView'
import { getFirmWorth } from '../src/engine/worth'
import { createTestPerson, startGame, withCash, withStaff } from '../balance/setups'
import type { GameState, Team } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const [PLACE] = TEAM_PLACES
if (!PLACE) throw new Error('No place')

const person = (role: 'trader' | 'deskLeader', id: string, skill = 50) => ({ ...createTestPerson(role, skill), id, name: id })
/** A firm that can afford a team, with a trader and somebody who could lead one. */
function createFirm(chiefSkill = 60): GameState {
  const state = withStaff(withCash(startGame(5), 20_000_000), person('trader', 'main'), person('deskLeader', 'chief', chiefSkill))
  return { ...state, office: { ...state.office, tierId: PLACE?.fromOffice ?? '' } }
}
const open = (state = createFirm()) => unwrap(openTeam(state, PLACE.id, 'Second desk', 'chief'))
const getTeam = ({ teams }: GameState): Team => {
  const [team] = teams.list
  if (!team) throw new Error('No team')
  return team
}
/** Only what happens in teams. */
function runTeamDays(state: GameState, days: number): GameState {
  let next = state
  for (let day = 0; day < days; day++) next = runTeams({ ...next, tick: next.tick + TICKS_PER_DAY })
  return next
}
const getCrew = (state: GameState) => getTeamPeople(state, getTeam(state)).filter(({ id }) => id !== getTeam(state).chiefId)

describe('opening a team', () => {
  test('costs the price of the place and seats the chief there', () => {
    const before = createFirm()
    const state = open(before)
    expect(before.accounts.firm.cash - state.accounts.firm.cash).toBe(PLACE.cost)
    expect(getChief(state, getTeam(state))?.id).toBe('chief')
    expect(countSeatedStaff(state)).toBe(countSeatedStaff(before) - 1)
  })
  test('needs a large enough office, a desk leader, cash, and a free place', () => {
    const firm = createFirm()
    expect(openTeam({ ...firm, office: { ...firm.office, tierId: 'garage' } }, PLACE.id, 'A', 'chief').ok).toBe(false)
    expect(openTeam(firm, PLACE.id, 'A', 'nobody').ok).toBe(false)
    expect(openTeam(withCash(firm, 10), PLACE.id, 'A', 'chief').ok).toBe(false)
    expect(openTeam(open(withStaff(firm, person('deskLeader', 'other'))), PLACE.id, 'A', 'other').ok).toBe(false)
  })
})

describe('money', () => {
  test('goes to and fro without getting more or less', () => {
    const state = open()
    const team = getTeam(state)
    const moved = giveMoney(state, team, 1_000)
    expect(getFirmWorth(moved)).toBeCloseTo(getFirmWorth(state), 4)
    expect(getAccount(moved, team.accountId)?.cash).toBe(1_000)
    expect(getTeam(moved).given).toBe(1_000)
  })
  test('follows the part that the player allows, both ways', () => {
    const state = runTeamDays(unwrap(setTeamShare(open(), 1, 0.2)), 1)
    const { accountId } = getTeam(state)
    expect(getAccount(state, accountId)?.cash).toBeGreaterThan(0.15 * getFirmWorth(state))
    const less = runTeamDays(unwrap(setTeamShare(state, 1, 0)), 1)
    expect(getAccount(less, accountId)?.cash).toBeCloseTo(0, 4)
    expect(setTeamShare(state, 1, 0.9).ok).toBe(false)
  })
  test('a chief never spends too much on one person or course', () => {
    const state = runTeamDays(open(), 1)
    expect(getSpendLimit(state, getTeam(state))).toBeLessThan(0.06 * (getAccount(state, getTeam(state).accountId)?.cash ?? 0))
  })
})

describe('a chief', () => {
  test('fills the seats alone, and tells why', () => {
    const state = runTeamDays(open(), 3600)
    expect(getCrew(state).length).toBeGreaterThanOrEqual(getSeats(getTeam(state)) - 2)
    expect(getTeamPeople(state, getTeam(state)).length).toBeLessThanOrEqual(getSeats(getTeam(state)))
    const joined = getTeam(state).log.find(({ kind }) => kind === 'joined')
    expect(joined?.reason).toBeTruthy()
    // Nobody of the main team was touched.
    expect(getMainStaff(state.staff).map(({ id }) => id)).toEqual(['main'])
  })
  test('does the same again from the same save', () => {
    const [a, b] = [runTeamDays(open(), 1200), runTeamDays(open(), 1200)]
    expect(getTeam(a)).toEqual(getTeam(b))
  })
  test('without one nobody is hired', () => {
    const state = open()
    const gone = { ...state, staff: state.staff.filter(({ id }) => id !== 'chief') }
    expect(getTeamPeople(runTeamDays(gone, 1800), getTeam(gone))).toHaveLength(0)
  })
  test('can be replaced, and the old one comes back if there is a seat', () => {
    const state = open(withStaff(createFirm(), person('deskLeader', 'other')))
    const next = unwrap(appointChief(state, 1, 'other'))
    expect(getChief(next, getTeam(next))?.id).toBe('other')
    expect(getMainStaff(next.staff).some(({ id }) => id === 'chief')).toBe(true)
  })
  test('is worth more with more skill', () => {
    const getPromise = (skill: number) => {
      const crews = [1, 2, 3].flatMap((luck) => {
        const state = open(createFirm(skill))
        return getCrew(runTeamDays({ ...state, teams: { ...state.teams, rngState: luck * 7919 } }, 4 * 3600))
      })
      return crews.reduce((sum, { potential }) => sum + (potential?.limit ?? 0), 0) / crews.length
    }
    expect(getPromise(95)).toBeGreaterThan(getPromise(15))
  })
})

describe('people', () => {
  test('come to the main team, and the chief minds', () => {
    const state = runTeamDays(open(), 1800)
    const [pick] = getCrew(state)
    if (!pick) throw new Error('Nobody was hired')
    expect(isManaged(state, pick)).toBe(true)
    const next = unwrap(takeFromTeam(state, pick.id))
    expect(getMainStaff(next.staff).some(({ id }) => id === pick.id)).toBe(true)
    expect(getTeam(next).mind.trust).toBeLessThan(getTeam(state).mind.trust)
    const back = unwrap(giveToTeam(next, pick.id, 1))
    expect(isManaged(back, pick)).toBe(true)
    expect(takeFromTeam(state, 'chief').ok).toBe(false)
  })
  test('need a free seat in the main team', () => {
    const state = runTeamDays(open(), 1800)
    const crowd = Array.from({ length: getStaffSlots(state) }, (_, i) => person('trader', `more-${i}`))
    expect(takeFromTeam(withStaff(state, ...crowd), getCrew(state)[0]?.id ?? '').ok).toBe(false)
  })
  test('of a team are not on the page of the main one, but the chief is', () => {
    const state = runTeamDays(open(), 1800)
    expect(getStaffTabView(state).members.map(({ id }) => id).sort()).toEqual(['chief', 'main'])
    expect(getTeamsView(state).teams[0]?.people.length).toBe(getCrew(state).length)
  })
})

test('a wish is known or refused', () => {
  const state = open()
  expect(getTeam(unwrap(setTeamWish(state, 1, 'team-young'))).mind.wishId).toBe('team-young')
  expect(setTeamWish(state, 1, 'nonsense').ok).toBe(false)
})

test('a team trades, pays its own costs, and can be closed again without losing money', () => {
  const state = runDays(runTeamDays(open(), 1800), 120)
  const { accountId } = getTeam(state)
  expect(state.desk.trades.some(({ traderId }) => getCrew(state).some(({ id }) => id === traderId))).toBe(true)
  const closed = unwrap(closeTeam(state, 1))
  expect(getAccount(closed, accountId)).toBeUndefined()
  expect(closed.teams.list).toHaveLength(0)
  expect(closed.staff.every((member) => member.accountId !== accountId)).toBe(true)
  // Selling costs a little.
  expect(getFirmWorth(closed) / getFirmWorth(state)).toBeGreaterThan(0.97)
  expect(getFirmWorth(closed)).toBeLessThanOrEqual(getFirmWorth(state) * 1.001)
})

describe('saves', () => {
  const save = (state: GameState): Record<string, unknown> => JSON.parse(JSON.stringify(state)) as Record<string, unknown>
  test('keep a team', () => {
    const state = runTeamDays(open(), 1800)
    const loaded = migrateSave(save(state))
    expect(loaded?.teams).toEqual(state.teams)
    expect(loaded?.staff.length).toBe(state.staff.length)
  })
  test('without teams load as before', () => {
    const { teams: _, ...old } = save(createFirm())
    expect(migrateSave(old)?.teams.list).toEqual([])
  })
  test('bring people and money back if the place is gone', () => {
    const state = runTeamDays(open(), 1800)
    const raw = save(state)
    const lost = migrateSave({ ...raw, teams: { ...state.teams, list: [{ ...getTeam(state), placeId: 'gone' }] } })
    if (!lost) throw new Error('Did not load')
    expect(lost.teams.list).toHaveLength(0)
    expect(lost.staff.every(({ accountId }) => accountId === 'firm')).toBe(true)
    expect(getFirmWorth(lost)).toBeCloseTo(getFirmWorth(state), 0)
  })
})

