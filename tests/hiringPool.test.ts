import { expect, test } from 'vitest'
import { createTestPerson, startGame, withCash, withStaff } from '../balance/setups'
import { TICKS_PER_DAY } from '../src/data/config'
import { FIRM_MILESTONES } from '../src/data/firmStages'
import { RECRUIT_AD, RECRUIT_PINS, RECRUIT_POOL_SIZE } from '../src/data/recruits'
import { pinRecruit, refreshRecruits, scoutRecruits, type ActionResult } from '../src/engine/actions'
import { getFirmSearch, getSupplyGrowth } from '../src/engine/hiringPool'
import { updateRecruits } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { getStaffTabView } from '../src/engine/selectors'
import type { GameState } from '../src/types/game'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const known = (state: GameState): GameState => ({ ...state, firmPath: { ...state.firmPath, milestones: FIRM_MILESTONES.map(({ id }) => id) } })
const passDays = (state: GameState, days: number, see: (state: GameState) => void = () => {}): GameState => {
  for (let i = 0; i < days; i++) {
    state = updateRecruits({ ...state, tick: state.tick + TICKS_PER_DAY })
    see(state)
  }
  return state
}
const hr = createTestPerson('hrManager', 80)
const ids = (state: GameState) => state.recruits.pool.map(({ person }) => person.id)
const average = (list: readonly number[]) => list.reduce((sum, value) => sum + value, 0) / list.length

test('a firm with a name gets more people who can do more, but no greater talents', () => {
  const meet = (prepare: (state: GameState) => GameState) => {
    const best = new Map<string, number>()
    const limit = new Map<string, number>()
    let most = 0
    for (let seed = 1; seed <= 25; seed++) {
      passDays(prepare(startGame(seed)), 1500, ({ recruits }) => {
        most = Math.max(most, recruits.pool.length)
        for (const { person } of recruits.pool) {
          best.set(`${seed}${person.id}`, Math.max(...Object.values(person.skills)))
          limit.set(`${seed}${person.id}`, person.potential!.limit)
        }
      })
    }
    return { most, count: best.size, best: average([...best.values()]), limit: average([...limit.values()]) }
  }
  const [unknown, famous] = [meet((state) => state), meet(known)]
  expect(unknown.most).toBe(RECRUIT_POOL_SIZE)
  expect(famous.most).toBeGreaterThan(RECRUIT_POOL_SIZE)
  expect(famous.count).toBeGreaterThan(unknown.count * 1.5)
  expect(famous.best).toBeGreaterThan(unknown.best + 5)
  expect(famous.limit).toBeLessThan(unknown.limit + 5)
  expect(getSupplyGrowth(known(startGame(1)))).toBeLessThan(1)
})

test('an ad replaces everybody who is not pinned, costs the firm money and needs a break', () => {
  const state = withCash(startGame(4), 1e6)
  const [first] = ids(state)
  const pinned = unwrap(pinRecruit(state, first!, true))
  const next = unwrap(refreshRecruits(pinned))
  expect(ids(next)).toHaveLength(RECRUIT_POOL_SIZE)
  expect(ids(next).filter((id) => ids(state).includes(id))).toEqual([first])
  expect(state.accounts.firm.cash - next.accounts.firm.cash).toBe(RECRUIT_AD.price)
  expect(refreshRecruits(next).ok).toBe(false)
  expect(refreshRecruits({ ...next, tick: next.recruits.nextRefreshTick! }).ok).toBe(true)
  expect(refreshRecruits(withCash(state, 1)).ok).toBe(false)
  expect(migrateSave(JSON.parse(JSON.stringify(next)))!.recruits).toEqual(next.recruits)
})

test('more people can be pinned with an HR manager, and pins can be taken off', () => {
  const pinAll = (state: GameState) => ids(state).reduce((next, id) => {
    const result = pinRecruit(next, id, true)
    return result.ok ? result.state : next
  }, state)
  const count = (state: GameState) => state.recruits.pool.filter(({ isPinned }) => isPinned).length
  const alone = pinAll(startGame(6))
  expect(count(alone)).toBe(RECRUIT_PINS.alone)
  expect(count(pinAll(withStaff(startGame(6), hr)))).toBeGreaterThan(RECRUIT_PINS.alone)
  const { person } = alone.recruits.pool.find(({ isPinned }) => isPinned)!
  expect(count(unwrap(pinRecruit(alone, person.id, false)))).toBe(0)
  expect(pinRecruit(alone, 'nobody', true).ok).toBe(false)
})

test('an HR manager finds more of the job that is asked for, a little more slowly', () => {
  const count = (role: 'analyst' | null) => {
    let found = 0
    for (let seed = 1; seed <= 30; seed++) {
      const state = withStaff(startGame(seed), hr)
      const later = passDays(role ? unwrap(scoutRecruits(state, role)) : state, 1200)
      found += later.recruits.pool.filter(({ person }) => person.role === 'analyst').length
    }
    return found
  }
  const [asked, usual] = [count('analyst'), count(null)]
  expect(asked, `${asked} against ${usual}`).toBeGreaterThan(usual * 1.5)
  const state = withStaff(startGame(1), hr)
  const scouting = unwrap(scoutRecruits(state, 'analyst'))
  expect(getFirmSearch(scouting).arrivalDays).toBeGreaterThan(getFirmSearch(state).arrivalDays)
  expect(migrateSave(JSON.parse(JSON.stringify(scouting)))!.recruits.scoutFor).toBe('analyst')
  // There is one already.
  expect(scoutRecruits(state, 'hrManager').ok).toBe(false)
  expect(scoutRecruits(startGame(1), 'analyst').ok).toBe(false)
  expect(getStaffTabView(scouting).hiringBoard?.scout?.role).toBe('analyst')
})
