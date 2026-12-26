import { afterEach, describe, expect, test } from 'vitest'
import { CHIEF_REVIEW_DAYS, RIVAL_GAP_DAYS, STARTING_CASH, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { INTERNS } from '../src/data/traders'
import { askOver, fireStaff, hireStaff } from '../src/engine/actions'
import { getInterns } from '../src/engine/applicants'
import { getAskReasons } from '../src/engine/rivalOffer'
import { enter } from '../src/engine/rivalFirm'
import { addHunter, changeRival, getFounderSkill, getRivalWorth } from '../src/engine/rivals'
import { runRivals } from '../src/engine/rivalStage'
import { getRivalViews } from '../src/engine/rivalsView'
import { getMarket } from '../src/engine/listings'
import { delist } from '../src/engine/stockMarket'
import { getJobSeekers } from '../src/engine/recruits'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState, Rival, StaffMember } from '../src/types/game'
import { createPerson, findBrokenNumbers, runDays, withStaff } from './helpers'

afterEach(() => setSwitchedOff())

const getRival = (state: GameState): Rival => {
  const [rival] = state.rivals.list
  if (!rival) throw new Error('No rival')
  return rival
}
const unwrap = (result: ReturnType<typeof askOver>): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
/** The player has taken the first intern. */
const start = (seed = 7): GameState => {
  const state = createInitialState(seed)
  return unwrap(hireStaff(state, getInterns(state)[0]?.id ?? ''))
}
/** Only the founder acts, and nobody works in between. */
const nextLook = (state: GameState): GameState =>
  runRivals({ ...state, tick: state.tick + CHIEF_REVIEW_DAYS * TICKS_PER_DAY }, TICK_DT)
const withCash = (state: GameState, cash: number): GameState =>
  changeRival(state, getRival(state).id, (rival) => ({
    ...rival,
    best: 1e12,
    firm: { ...rival.firm, accounts: { firm: { ...rival.firm.accounts.firm, cash } } },
  }))
const withPeople = (state: GameState, ...staff: StaffMember[]): GameState =>
  changeRival(state, getRival(state).id, (rival) => ({ ...rival, firm: { ...rival.firm, staff } }))

describe('the founder', () => {
  test('starts like the player, with an intern whom the player did not take', () => {
    const empty = nextLook(createInitialState(7))
    expect(getRival(empty).firm.staff).toHaveLength(0)
    const state = nextLook(start())
    const rival = getRival(state)
    const [first] = rival.firm.staff
    expect(rival.firm.staff).toHaveLength(1)
    expect(getInterns(state).map(({ id }) => id)).toContain(first?.id)
    expect(first?.id).not.toBe(state.staff[0]?.id)
    expect(rival.ties[first?.id ?? '']).toBe('turnedDown')
    expect(rival.firm.accounts.firm.cash).toBeLessThanOrEqual(STARTING_CASH)
    expect(state.journal.some(({ kind }) => kind === 'rivalHired')).toBe(true)
    // Nobody can work in two places, and somebody is always left for a firm that starts again.
    expect(getJobSeekers(state).some(({ person }) => person.id === first?.id)).toBe(false)
    expect(getJobSeekers(state).filter(({ person }) => INTERNS.some(({ id }) => person.id.startsWith(id))).length).toBeGreaterThan(0)
  })

  test('hires, moves and buys with rising money, and stays small', () => {
    let state = withCash(start(), 3_000_000)
    for (let i = 0; i < 40; i++) state = nextLook(state)
    const { firm, log } = getRival(state)
    expect(firm.staff).toHaveLength(6)
    expect(firm.office.tierId).toBe('boutique-city-office')
    expect(firm.staff.some(({ role }) => role === 'analyst')).toBe(true)
    expect(firm.office.owned.length).toBeGreaterThan(2)
    expect(new Set(log.map(({ kind }) => kind)).size).toBeGreaterThan(3)
    expect(firm.accounts.firm.cash).toBeLessThan(3_000_000)
  })

  test('judges people better with the years', () => {
    const state = createInitialState(3)
    const rival = getRival(state)
    expect(getFounderSkill({ ...state, tick: 100 * 72_000 }, rival)).toBeGreaterThan(getFounderSkill(state, rival) + 5)
  })

  test('gives up without money, and somebody else opens a firm later', () => {
    const poor = withPeople(withCash(start(), 10), createPerson('trader', 'ann', 40))
    const closed = nextLook(poor)
    expect(closed.rivals.list).toHaveLength(0)
    expect(closed.journal.some(({ kind }) => kind === 'rivalClosed')).toBe(true)
    expect(getJobSeekers(closed).some(({ person }) => person.id === 'ann')).toBe(true)
    const later = runRivals({ ...closed, tick: closed.tick + RIVAL_GAP_DAYS * TICKS_PER_DAY }, TICK_DT)
    expect(getRival(later).id).not.toBe(getRival(poor).id)
    expect(later.journal.some(({ kind }) => kind === 'rivalOpened')).toBe(true)
  })
})

describe('both firms', () => {
  test('share the market and nothing else', () => {
    const state = runDays(start(), 200)
    const rival = getRival(state)
    expect(rival.firm.staff[0]?.xp).toBeGreaterThan(0)
    const view = enter(state, rival.firm)
    expect(view.assets).toBe(state.assets)
    expect(view.recruits.pool).toEqual([])
    expect(view.accounts).not.toHaveProperty('fund')
    const before = { ...state, tick: state.tick + TICKS_PER_DAY }
    const after = runRivals(before, TICK_DT)
    const { rivals: _rivals, assets: _assets, journal: _journal, ...rest } = after
    for (const key of Object.keys(rest) as (keyof typeof rest)[]) expect(after[key]).toBe(before[key])
    expect(findBrokenNumbers(state.rivals)).toEqual([])
  })

  test('the player keeps the level of somebody who comes back', () => {
    const ann = { ...createPerson('trader', 'ann', 50), level: 12 }
    const gone = unwrap(fireStaff(withStaff(7, ann, createPerson('trader', 'bob', 50)), 'ann'))
    expect(gone.rivals.hunters.map(({ member, tie }) => [member.id, tie])).toEqual([['ann', 'worked']])
    const back = unwrap(hireStaff({ ...gone, accounts: { firm: { ...gone.accounts.firm, cash: 1e6 } } }, 'ann'))
    expect(back.staff.find(({ id }) => id === 'ann')?.level).toBe(12)
    expect(back.rivals.hunters).toHaveLength(0)
  })

  test('whoever is let go can start next door', () => {
    // The founder may also pick somebody else, so this is a game in which they do not.
    const star = { ...createPerson('trader', 'ann', 85), level: 30 }
    let state = withCash(addHunter(start(8), star, 'worked', 2_000), 100_000)
    for (let i = 0; i < 4 && !getRival(state).ties.ann; i++) state = nextLook({ ...state, rivals: { ...state.rivals, hunters: state.rivals.hunters.map((hunter) => ({ ...hunter, untilTick: Infinity })) } })
    const rival = getRival(state)
    expect(rival.firm.staff.find(({ id }) => id === 'ann')?.level).toBe(30)
    expect(rival.starIds).toContain('ann')
    expect(state.rivals.hunters.some(({ member }) => member.id === 'ann')).toBe(false)
  })

  test('people next door decide themselves whether they come over', () => {
    const ann = { ...createPerson('trader', 'ann', 60), level: 20 }
    const rich = (morale: number, seed: number) => {
      const state = withPeople(start(seed), { ...ann, morale })
      return { ...state, accounts: { ...state.accounts, firm: { ...state.accounts.firm, cash: 1e6 } } }
    }
    const countWho = (morale: number) =>
      Array.from({ length: 20 }, (_, seed) => unwrap(askOver(rich(morale, seed), 'ann'))).filter(({ staff }) => staff.some(({ id }) => id === 'ann')).length
    const happy = countWho(1)
    const sad = countWho(0)
    expect(sad).toBeGreaterThan(happy + 5)
    const state = rich(0, 1)
    expect(getAskReasons(state, getRival(state), { ...ann, morale: 0 }).some(({ isFor }) => isFor)).toBe(true)

    const come = Array.from({ length: 20 }, (_, seed) => rich(0, seed)).find((s) => unwrap(askOver(s, 'ann')).staff.length > s.staff.length)
    if (!come) throw new Error('Nobody comes')
    const next = unwrap(askOver(come, 'ann'))
    expect(next.accounts.firm.cash).toBeLessThan(1e6)
    expect(getRival(next).firm.staff).toHaveLength(0)
    const refuse = Array.from({ length: 40 }, (_, seed) => rich(1, seed)).find((s) => unwrap(askOver(s, 'ann')).staff.length === s.staff.length)
    if (!refuse) throw new Error('Nobody stays')
    const stayed = unwrap(askOver(refuse, 'ann'))
    expect(stayed.accounts.firm.cash).toBe(1e6)
    expect(askOver(stayed, 'ann').ok).toBe(false)
  })
})

describe('saves', () => {
  const save = (state: GameState): Record<string, unknown> => JSON.parse(JSON.stringify(state)) as Record<string, unknown>
  test('keep a rival and people without a job', () => {
    const state = addHunter(runDays(start(), 400), createPerson('trader', 'ann', 50), 'worked')
    const loaded = migrateSave(save(state))
    expect(loaded?.rivals).toEqual(save(state).rivals)
    expect(getRivalViews(state)[0]?.worth).toBeCloseTo(getRivalWorth(state, getRival(state).firm))
  })
  test('from before get a new firm next door', () => {
    const { rivals: _, ...old } = save(runDays(start(), 5))
    expect(getRival(migrateSave(old) as GameState).firm.staff).toEqual([])
  })
})

test('without the feature the firm next door stands still, and people who leave are gone', () => {
  setSwitchedOff(['feature:rivals'])
  const state = runDays(start(), 20)
  expect(getRival(state).firm.staff).toHaveLength(0)
  expect(unwrap(fireStaff(state, state.staff[0]?.id ?? '')).rivals.hunters).toHaveLength(0)
})

test('shares of a company that is gone leave the firm next door too', () => {
  const state = start()
  const [stock] = getMarket(state).stocks
  if (!stock) throw new Error('No stock')
  const holds = changeRival(state, getRival(state).id, (rival) => {
    const { firm } = rival.firm.accounts
    return { ...rival, firm: { ...rival.firm, accounts: { firm: { ...firm, holdings: { [stock.id]: { shares: 10, costBasis: 100 } } } } } }
  })
  const before = getRival(holds).firm.accounts.firm.cash
  const { firm } = getRival(delist(holds, stock.id, 7)).firm.accounts
  expect(firm.holdings).toEqual({})
  expect(firm.cash - before).toBeCloseTo(70)
})
