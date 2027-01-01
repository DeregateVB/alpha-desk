import { hireModel } from '../balance/grades'
import { expect, test, vi } from 'vitest'
import { STOCKS } from '../src/data/assets'
import { JUDGMENT_ERROR } from '../src/data/skillCurves'
import { buyAsset } from '../src/engine/actions'
import { getCompanyFigures } from '../src/engine/investors'
import { addLeanings, decide, judge, readCurve } from '../src/engine/decision'
import { startEvent } from '../src/engine/events'
import { getSalary } from '../src/engine/person'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { getOutput } from '../src/engine/staffMember'
import type { ActionResult } from '../src/engine/actions'
import type { GameEventDefinition, GameState, Perk, StockDefinition } from '../src/types/game'
import { runDays, withAccount } from './helpers'
import saveV4 from './save-v4.json'

// Content of its own, so the tests hold whatever the real registries contain.
vi.mock('../src/data/events', () => {
  const EVENTS: GameEventDefinition[] = [
    {
      id: 'sector-slump',
      name: 'Slump',
      description: '',
      reach: 'sector',
      timesPerYear: 0,
      durationDays: 20,
      effects: [{ priceMove: -0.3, marginMult: 0.5 }],
    },
    {
      id: 'often',
      name: 'Often',
      description: '',
      reach: 'company',
      timesPerYear: 50,
      durationDays: 5,
      effects: [{ volatilityMult: 2 }],
    },
  ]
  return { EVENTS }
})
vi.mock('../src/data/perks', () => {
  const perk: Perk = {
    id: 'driven',
    kind: 'trait',
    name: 'Driven',
    description: '',
    modifiers: { outputMult: 1.2, salaryMult: 1.5 },
  }
  return { PERKS: [perk], PERKS_BY_ID: new Map([[perk.id, perk]]) }
})

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const reload = (state: GameState) => migrateSave(JSON.parse(JSON.stringify(state)))
const stock = (id: string): StockDefinition => {
  const def = STOCKS.find((s) => s.id === id)
  if (!def) throw new Error(id)
  return def
}

test('a version 4 save keeps its money, shares, team and rules', () => {
  const state = migrateSave(saveV4)
  const { firm } = state?.accounts ?? {}
  expect(firm?.cash).toBe(saveV4.cash)
  expect(firm?.holdings).toEqual(saveV4.holdings)
  expect(firm?.upkeep).toEqual(saveV4.upkeep)
  expect(firm?.stats).toEqual(saveV4.stats)
  expect(firm?.sweepableDividends).toBe(saveV4.automation.dividendCash)
  expect(firm?.reinvestsDividends).toBe(false)
  expect(firm?.accruedDividends.adx).toBe(saveV4.assets.adx.accruedDividend)
  expect(state?.staff.map((m) => [m.id, m.skills, m.level])).toEqual(
    saveV4.staff.map((m) => [m.id, m.skills, m.level]),
  )
  expect(state?.automation.rules).toHaveLength(saveV4.automation.rules.length)
  expect(Object.keys(state ?? {})).not.toContain('cash')
})

test('a game in progress survives saving and loading unchanged', () => {
  let state = unwrap(hireModel(createInitialState(7), 'trader-mina-park'))
  state = unwrap(buyAsset(withAccount(state, 'second', 5_000), 'nova', 10, 'second'))
  state = runDays(startEvent(state, 'sector-slump', { reach: 'sector', sector: 'Energy' }), 3)
  expect(state.events.active.length).toBeGreaterThan(0)
  expect(reload(state)).toEqual(state)
})

test('people who are not in the registry survive a reload', () => {
  const state = unwrap(hireModel(createInitialState(7), 'trader-mina-park'))
  const staff = state.staff.map((m) => ({ ...m, id: 'generated-1', name: 'Alex Doe' }))
  expect(reload({ ...state, staff })?.staff).toEqual(staff)
})

test('accounts never touch each other', () => {
  const start = unwrap(buyAsset(createInitialState(7), 'helio', 20))
  const alone = runDays(start, 100)
  const both = runDays(unwrap(buyAsset(withAccount(start, 'second', 5_000), 'helio', 50, 'second')), 100)
  // Only the price can carry something over, and one share of a large company hardly moves it.
  expect(both.accounts.firm.holdings).toEqual(alone.accounts.firm.holdings)
  expect(both.accounts.firm.cash).toBeCloseTo(alone.accounts.firm.cash, 3)
  expect(both.accounts.second?.stats.totalDividends).toBeGreaterThan(0)
  expect(buyAsset(start, 'helio', 1, 'nobody').ok).toBe(false)
})

test('an account without money cannot fall back on the firm', () => {
  const hired = unwrap(hireModel(withAccount(createInitialState(7), 'second', 0), 'trader-mina-park'))
  const staff = hired.staff.map((m) => ({ ...m, accountId: 'second' }))
  const state = runDays({ ...hired, staff }, 30)
  expect(state.accounts.firm.cash).toBe(hired.accounts.firm.cash)
  expect(state.accounts.second?.upkeep.unpaid).toBeGreaterThan(0)
})

test('an event hits its sector, lasts and lowers the business for good', { tags: 'slow' }, () => {
  const hit = (s: GameState) => startEvent(s, 'sector-slump', { reach: 'sector', sector: 'Energy' })
  // Both stocks are read from the same games, because these take long.
  const average = (change: (state: GameState) => GameState) => {
    const sums = { helio: 0, mercy: 0 }
    for (let seed = 1; seed <= 60; seed++) {
      const state = runDays(change(createInitialState(seed)), 20)
      sums.helio += Math.log((state.assets.helio?.price ?? 0) / stock('helio').basePrice) / 60
      sums.mercy += Math.log((state.assets.mercy?.price ?? 0) / stock('mercy').basePrice) / 60
    }
    return sums
  }
  const [slump, normal] = [average(hit), average((s) => s)]
  expect(slump.helio - normal.helio).toBeLessThan(-0.25)
  expect(Math.abs(slump.mercy - normal.mercy)).toBeLessThan(0.02)

  const after = runDays(hit(createInitialState(1)), 21)
  expect(after.events.active.some((e) => e.eventId === 'sector-slump')).toBe(false)
  expect(after.companies.helio?.netMargin).toBeCloseTo(stock('helio').company.netMargin / 2)
  expect(after.journal.map((entry) => entry.kind)).toContain('eventEnded')
})

test('random events come at about their rate', { tags: 'slow' }, () => {
  const state = runDays(createInitialState(3), 504)
  // About 165 expected in two years. The running one on the same company blocks a few.
  expect(state.events.nextId).toBeGreaterThan(110)
  expect(state.events.nextId).toBeLessThan(220)
})

test('company figures agree with each other', () => {
  const state = runDays(createInitialState(5), 10)
  for (const def of STOCKS) {
    const figures = getCompanyFigures(state, def)
    const { sharesOutstanding } = def.company
    expect(figures.earningsPerShare * sharesOutstanding).toBeCloseTo(figures.profitAnnual, 0)
    expect((figures.priceEarnings ?? 0) * figures.profitAnnual).toBeCloseTo(figures.marketCap, -3)
  }
})

test('a perk changes only the person who has it', () => {
  let state = createInitialState(7)
  const { firm } = state.accounts
  state = { ...state, accounts: { firm: { ...firm, cash: 50_000 } } }
  state = unwrap(hireModel(unwrap(hireModel(state, 'trader-mina-park')), 'analyst-omar-haddad'))
  const [mina, omar] = state.staff
  if (!mina || !omar) throw new Error('Nobody hired')
  const driven = { ...mina, perks: ['driven'] }
  expect(getOutput(driven)).toBeCloseTo(getOutput(mina) * 1.2)
  expect(getSalary(driven)).toBeCloseTo(mina.salaryPerMinute * 1.5)
  const after = runDays({ ...state, staff: [driven, omar] }, 30)
  // Half a minute, so that nobody gets a raise for a new level.
  expect(after.staff[0]?.record.salary).toBeCloseTo((mina.salaryPerMinute * 1.5) / 2)
  expect(after.staff[1]?.record.salary).toBeCloseTo(omar.salaryPerMinute / 2)
})

test('every step in skill leads to clearly better choices', () => {
  const options = [
    { choice: 'great', value: 30, scale: 100 },
    { choice: 'good', value: 15, scale: 100 },
    { choice: 'poor', value: -10, scale: 100 },
    { choice: 'awful', value: -30, scale: 100 },
  ]
  const results = [1, 10, 20, 30, 50, 70, 99].map((skill) => {
    let rngState = 1
    let sum = 0
    for (let i = 0; i < 20_000; i++) {
      const decision = decide(rngState, options, skill)
      rngState = decision.rngState
      sum += options.find((o) => o.choice === decision.picked?.choice)?.value ?? 0
    }
    return sum / 20_000
  })
  results.slice(1).forEach((result, i) => expect(result).toBeGreaterThan((results[i] ?? 0) + 1))
})

test('a leaning nudges people, tells their reason and never forces them', () => {
  const count = (bold: number, better: number) => {
    let picks = 0
    let rngState = 3
    for (let i = 0; i < 2_000; i++) {
      const options = [
        { choice: 'safe', value: 100 + better, scale: 100, leans: { bold: -1 } },
        { choice: 'risky', value: 100, scale: 100, leans: { bold: 1 } },
      ]
      const { rngState: next, picked } = decide(rngState, options, 99, { bold })
      rngState = next
      if (picked?.choice === 'risky') picks += 1
    }
    return picks / 2_000
  }
  expect(count(0, 0)).toBeCloseTo(0.5, 1)
  expect(count(1, 0)).toBeGreaterThan(0.9)
  expect(count(-1, 0)).toBeLessThan(0.1)
  // Much too bad an idea, however bold someone is.
  expect(count(1, 100)).toBeLessThan(0.1)

  const { picked } = decide(3, [{ choice: 1, value: 1, scale: 100, leans: { bold: 1 }, skill: 99 }], 99, { bold: 1 })
  expect(picked?.reason).toBe('bold')
  expect(addLeanings({ bold: 0.8 }, { bold: 0.8 })).toEqual({ bold: 1 })
})

test('a guess is off by about what the curve says', () => {
  for (const [skill, error] of JUDGMENT_ERROR) {
    let rngState = 9
    let squares = 0
    for (let i = 0; i < 5_000; i++) {
      const guess = judge(rngState, 100, 100, skill)
      rngState = guess.rngState
      squares += (guess.estimate / 100 - 1) ** 2
    }
    expect(Math.sqrt(squares / 5_000)).toBeCloseTo(error, 1)
  }
  expect(readCurve(JUDGMENT_ERROR, 40)).toBeCloseTo(0.2)
  expect(readCurve(JUDGMENT_ERROR, 200)).toBe(0.022) // the point for masters, at 139
})
