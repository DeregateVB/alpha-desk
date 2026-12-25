import { afterEach, describe, expect, test } from 'vitest'
import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { BOSS_POSTS } from '../src/data/bosses'
import { runBosses } from '../src/engine/bossStage'
import { getCustomerSkill } from '../src/engine/bosses'
import { getResults } from '../src/engine/company'
import { getCompanyPage } from '../src/engine/companyPage'
import { getHandledGrowth } from '../src/engine/growth'
import { chooseForJob } from '../src/engine/hiring'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { migrateSave } from '../src/engine/save'
import { createInitialState } from '../src/engine/state'
import { closeCompany } from '../src/engine/stockMarket'
import { setSwitchedOff } from '../src/engine/switches'
import type { Boss, CompanyState, GameState } from '../src/types/game'

afterEach(() => setSwitchedOff())

const fresh = createInitialState(5)
const mods = getModifiers(fresh)
const ids = getMarket(fresh).stocks.map(({ id }) => id)
const id = ids[0] ?? ''

function run(state: GameState, days: number, keep: (state: GameState) => GameState = (s) => s): GameState {
  for (let day = 0; day < days; day++) state = runBosses(keep({ ...state, tick: state.tick + TICKS_PER_DAY }), TICK_DT, mods)
  return state
}
const get = (state: GameState, companyId = id): CompanyState & Required<Pick<CompanyState, 'bosses'>> => {
  const company = state.companies[companyId]
  if (!company?.bosses) throw new Error(companyId)
  return { ...company, bosses: company.bosses }
}
const change = (state: GameState, companyId: string, part: Partial<CompanyState>): GameState => {
  const company = state.companies[companyId]
  if (!company) throw new Error(companyId)
  return { ...state, companies: { ...state.companies, [companyId]: { ...company, ...part } } }
}

const led: GameState = {
  ...fresh,
  companies: Object.fromEntries(Object.entries(fresh.companies).map(([key, company]) => [key, { ...company, leader: { skill: 50, boldness: 0.5 } }])),
}
const staffed = run(led, 60)

/** Everyone at the company is as good as this. */
function withSkill(state: GameState, skill: number): GameState {
  const { bosses } = get(state)
  const set = (boss: Boss): Boss => ({ ...boss, skill })
  const team = Object.fromEntries(BOSS_POSTS.map((post) => [post.id, set(bosses.team[post.id] ?? bosses.ceo)]))
  return change(state, id, { leader: { skill, boldness: 0.5 }, bosses: { ...bosses, ceo: set(bosses.ceo), team, boardTick: Infinity, reviewTick: Infinity } })
}

test('listed companies get a CEO who fills the jobs, and nobody has two of them', () => {
  const people = ids.flatMap((key) => {
    const { ceo, team } = get(staffed, key).bosses
    return [ceo, ...Object.values(team)]
  })
  expect(people.length).toBeGreaterThan(ids.length * 3)
  const all = [...people, ...staffed.bosses.free.map(({ boss }) => boss)].map((boss) => boss.id)
  expect(new Set(all).size).toBe(all.length)
  // Companies in the background stay one number.
  const hidden = Object.keys(staffed.companies).filter((key) => !ids.includes(key))
  expect(hidden.every((key) => !staffed.companies[key]?.bosses)).toBe(true)
})

test('good people make a company work better, by its results', () => {
  const [bad, good] = [20, 85].map((skill) => run(withSkill(staffed, skill), 1)) as [GameState, GameState]
  const profit = (state: GameState) => getResults(state, get(state)).profitAnnual
  expect(profit(good)).toBeGreaterThan(profit(bad))
  expect(getHandledGrowth(get(good))).toBeGreaterThan(getHandledGrowth(get(bad)))
  expect(getCustomerSkill(get(good))).toBeGreaterThan(getCustomerSkill(get(bad)) ?? 99)
  setSwitchedOff(['feature:bosses'])
  expect(profit(good)).toBeCloseTo(profit(bad))
})

test('what heads of finance save, others waste', () => {
  const sum = ids.reduce((total, key) => {
    const { bosses, netMargin, revenueAnnual } = get(staffed, key)
    return total + bosses.saves * Math.max(0, netMargin) * revenueAnnual
  }, 0)
  const all = ids.reduce((total, key) => total + get(staffed, key).netMargin * get(staffed, key).revenueAnnual, 0)
  expect(Math.abs(sum / all)).toBeLessThan(0.01)
})

test('boards fire more often when things go badly', () => {
  const count = (strain: number) => {
    const end = run(staffed, 700, (state) => ({
      ...state,
      companies: Object.fromEntries(Object.entries(state.companies).map(([key, company]) => [key, { ...company, strain }])),
    }))
    return ids.filter((key) => get(end, key).bosses.ceo.id !== get(staffed, key).bosses.ceo.id).length
  }
  expect(count(1)).toBeGreaterThan(count(0) * 1.5)
})

test('people of a company that closes look for a job', () => {
  const before = get(staffed).bosses
  const closed = closeCompany(staffed, id)
  const free = closed.bosses.free.map(({ boss }) => boss.id)
  expect(free).toContain(before.ceo.id)
  expect(free.length).toBeGreaterThan(staffed.bosses.free.length)
  expect(closed.bosses.free[0]?.boss.from?.name).toBe(staffed.companies[id]?.name)
})

test('the page says who runs it and what happened, and never how good they are', () => {
  const page = getCompanyPage(staffed, id)
  expect(page?.bosses?.ceo.name).toBe(get(staffed).bosses.ceo.name)
  expect(page?.bosses?.changes.length).toBeGreaterThan(0)
  expect(JSON.stringify(page?.bosses)).not.toMatch(/skill/i)
})

test('saves keep everyone, old ones get people later, and broken ones load', () => {
  const load = (state: unknown) => migrateSave(JSON.parse(JSON.stringify(state)))
  const loaded = load(staffed)
  expect(loaded?.bosses).toEqual(staffed.bosses)
  expect(loaded?.companies[id]?.bosses).toEqual(staffed.companies[id]?.bosses)
  const { bosses: _bosses, ...older } = change(staffed, id, { bosses: undefined })
  expect(load(older)?.bosses).toEqual({ free: [], nextId: 1 })
  const broken = { ...get(staffed).bosses, team: { gone: 1, sales: null }, log: [7, { postId: 'gone' }] }
  expect(load(change(staffed, id, { bosses: broken as never }))?.companies[id]?.bosses).toMatchObject({ team: {}, log: [] })
})

describe('whoever fills a job', () => {
  const people = [30, 45, 60, 80].map((skill) => ({ person: skill, skill }))
  const average = (skill: number, applicants = people, nature = {}) => {
    let sum = 0
    for (let seed = 0; seed < 400; seed++) sum += chooseForJob(seed * 7919, { skill: 40, hurdle: 5, isTaken: true }, applicants, skill, nature).picked ?? 40
    return sum / 400
  }
  test('finds better people with more skill', () => {
    expect(average(90)).toBeGreaterThan(average(20) + 5)
  })
  test('falls for a big name without it', () => {
    const named = people.map((entry) => ({ ...entry, fame: entry.skill === 30 ? 10 : 0 }))
    expect(average(10, named)).toBeLessThan(average(10))
    expect(average(95, named)).toBeCloseTo(average(95), 0)
  })
  test('stands by the people who are here when loyal', () => {
    expect(average(50, people, { loyal: 1 })).toBeLessThan(average(50, people, { loyal: -1 }))
  })
})
