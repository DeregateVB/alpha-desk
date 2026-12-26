import { describe, expect, test } from 'vitest'
import { TICKS_PER_DAY } from '../src/data/config'
import { TEAM_PLACES } from '../src/data/teams'
import { appointChief, closeTeam, giveToTeam, openTeam, takeCourse, type ActionResult } from '../src/engine/actions'
import { setAccount } from '../src/engine/accounts'
import { runCourses } from '../src/engine/courses'
import { migrateSave } from '../src/engine/save'
import { getStaffSlots } from '../src/engine/office'
import { getChief } from '../src/engine/teams'
import { getTeamsView } from '../src/engine/teamsView'
import { runTeams } from '../src/engine/teamStage'
import { getLeadGuess, getLeadSkill } from '../src/engine/veterans'
import { createTestPerson, startGame, withCash, withStaff } from '../balance/setups'
import type { GameState, StaffMember, StaffRole } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const PLACE = TEAM_PLACES[0]!
const person = (role: StaffRole, id: string, level = 20): StaffMember => ({ ...createTestPerson(role, 60), id, name: id, level, xp: 7 })
const find = (state: GameState, id: string): StaffMember => state.staff.find((member) => member.id === id)!
const firm = (() => {
  const state = withStaff(withCash(startGame(5), 20_000_000), person('trader', 'ann'), person('analyst', 'ben'), person('deskLeader', 'chief'))
  return { ...state, office: { ...state.office, tierId: PLACE.fromOffice } }
})()
const getTeam = (state: GameState) => state.teams.list[0]!

describe('a trader who becomes a chief', () => {
  const led = unwrap(openTeam(firm, PLACE.id, 'Second desk', 'ann'))
  const ann = find(led, 'ann')
  test('leads with a talent of their own, and keeps a part of the levels', () => {
    expect(getChief(led, getTeam(led))?.id).toBe('ann')
    expect(ann.role).toBe('deskLeader')
    expect(ann.level).toBe(10)
    expect(ann.skills.leadership).toBe(getLeadSkill(find(firm, 'ann')))
    expect(Object.keys(ann.skills).sort()).toEqual(['judgment', 'leadership'])
  })
  test('goes back to the old job as it was, and on as a chief later', () => {
    const back = find(unwrap(appointChief(led, getTeam(led).id, 'chief')), 'ann')
    const { role, skills, level, xp, perks, items, accountId } = back
    const old = find(firm, 'ann')
    expect({ role, skills, level, xp, perks, items, accountId }).toEqual({
      role: old.role, skills: old.skills, level: old.level, xp: old.xp, perks: old.perks, items: old.items, accountId: 'firm',
    })
    const again = unwrap(appointChief(unwrap(appointChief(led, 1, 'chief')), 1, 'ann'))
    expect(find(again, 'ann').skills).toEqual(ann.skills)
    expect(find(again, 'ann').level).toBe(ann.level)
  })
  test('gets a course for leading done, also with the old job back, and a save keeps it', () => {
    // The team pays.
    const rich = setAccount(led, { ...led.accounts[ann.accountId]!, cash: 1e6 })
    const paid = unwrap(takeCourse(rich, 'ann', 'evening-class', 'judgment'))
    const back = unwrap(appointChief(paid, 1, 'chief'))
    const study = find(back, 'ann').study
    expect(study?.skill).toBe('judgment')
    const loaded = migrateSave(JSON.parse(JSON.stringify(back)))!
    expect(find(loaded, 'ann').study).toEqual(study)
    const done = find(runCourses({ ...loaded, tick: Math.ceil((study?.endsTick ?? 0) / TICKS_PER_DAY) * TICKS_PER_DAY }), 'ann')
    expect(done.study).toBeUndefined()
    expect(done.skills).toEqual(find(back, 'ann').skills)
    expect(done.otherJob?.skills.judgment).toBeGreaterThan(ann.skills.judgment ?? 0)
  })
  test('comes back when the team closes', () => {
    expect(find(unwrap(closeTeam(led, 1)), 'ann').role).toBe('trader')
  })
  test('survives a save, old job included', () => {
    expect(find(migrateSave(JSON.parse(JSON.stringify(led)))!, 'ann')).toEqual(ann)
  })
  test('leaves no trace in the rest of the game', () => {
    expect(runDays(led, 30).tick).toBeGreaterThan(led.tick)
  })
})

test('somebody of a team can lead it, and stays there without a free seat in the main team', () => {
  const open = unwrap(openTeam(firm, PLACE.id, 'Second desk', 'chief'))
  const own = unwrap(appointChief(unwrap(giveToTeam(open, 'ben', 1)), 1, 'ben'))
  expect(getChief(own, getTeam(own))?.id).toBe('ben')
  const crowd = Array.from({ length: getStaffSlots(own) }, (_, i) => person('trader', `extra-${i}`))
  const full = withStaff(own, ...crowd)
  const next = unwrap(appointChief(full, 1, 'extra-0'))
  const refilled = withStaff(next, person('trader', 'late'), person('trader', 'later'))
  const last = unwrap(appointChief(refilled, 1, 'late'))
  const former = find(last, 'extra-0')
  expect(former.role).toBe('trader')
  expect([getTeam(last).accountId, 'firm']).toContain(former.accountId)
})

test('a team without a chief picks one of its own after a while', () => {
  const open = unwrap(giveToTeam(unwrap(openTeam(firm, PLACE.id, 'Second desk', 'chief')), 'ann', 1))
  let state: GameState = { ...open, staff: open.staff.filter(({ id }) => id !== 'chief') }
  let days = 0
  for (; days < 20_000 && !getChief(state, getTeam(state)); days++) state = runTeams({ ...state, tick: state.tick + TICKS_PER_DAY })
  expect(getChief(state, getTeam(state))?.id).toBe('ann')
  expect(state.journal.some(({ kind }) => kind === 'teamChief')).toBe(true)
})

test('the player sees a guess that always holds the truth', () => {
  const ann = find(firm, 'ann')
  const { low, high } = getLeadGuess(firm, ann)
  expect(low).toBeLessThanOrEqual(getLeadSkill(ann))
  expect(high).toBeGreaterThanOrEqual(getLeadSkill(ann))
  expect(getTeamsView(firm).offer?.chiefs.filter(({ group }) => group === 'veteran').map(({ id }) => id).sort()).toEqual(['ann', 'ben'])
})
