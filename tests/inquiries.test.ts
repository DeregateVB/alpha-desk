import { afterEach, expect, test } from 'vitest'
import { createGame, createTestPerson, withStaff } from '../balance/setups'
import { BOSS_USUAL_SKILL, TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { runBosses } from '../src/engine/bossStage'
import { getCompanyPage } from '../src/engine/companyPage'
import { getSureness, getTipped, getToldMove, getVerdicts, weighVerdict } from '../src/engine/inquiries'
import { runInquiries } from '../src/engine/inquiryStage'
import { getJudgedCompanies } from '../src/engine/inquiryView'
import { getMarket } from '../src/engine/listings'
import { getModifiers } from '../src/engine/modifiers'
import { getOpinion } from '../src/engine/opinions'
import { migrateSave } from '../src/engine/save'
import { getOutlooks } from '../src/engine/signals'
import { setSwitchedOff } from '../src/engine/switches'
import type { Boss, GameState, StockDefinition, Verdict } from '../src/types/game'

afterEach(() => setSwitchedOff())

const weak = { ...createTestPerson('analyst', 10), id: 'weak' }
const strong = { ...createTestPerson('analyst', 95), id: 'strong' }
const trader = { ...createTestPerson('trader', 60), id: 'trader' }

const base = createGame(5, 300_000)
const mods = getModifiers(base)
let world: GameState = {
  ...base,
  companies: Object.fromEntries(Object.entries(base.companies).map(([id, company]) => [id, { ...company, leader: { skill: 50, boldness: 0.5 } }])),
}
for (let day = 0; day < 60; day++) world = runBosses({ ...world, tick: world.tick + TICKS_PER_DAY }, TICK_DT, mods)

const dig = (state: GameState, days: number): GameState => {
  for (let day = 0; day < days; day++) state = runInquiries({ ...state, tick: state.tick + TICKS_PER_DAY }, TICK_DT, mods)
  return state
}
const [def] = getMarket(world).stocks as [StockDefinition]

/** Everyone at the company has this skill, and as many customers more or fewer than it serves. */
function withBosses(state: GameState, skill: number, customers = 1): GameState {
  const company = state.companies[def.id]
  if (!company?.bosses) throw new Error('No bosses')
  const set = (boss: Boss): Boss => ({ ...boss, skill })
  const { ceo, team } = company.bosses
  const bosses = { ...company.bosses, ceo: set(ceo), team: Object.fromEntries(Object.entries(team).map(([id, boss]) => [id, set(boss)])) }
  return {
    ...state,
    companies: { ...state.companies, [def.id]: { ...company, bosses, leader: { skill, boldness: 0.5 }, demandAnnual: company.revenueAnnual * customers } },
  }
}
/** An analyst who thinks that everyone there has this skill. */
function judgeAll(state: GameState, skill: number, sure = 1): Verdict {
  const bosses = state.companies[def.id]?.bosses
  if (!bosses) throw new Error('No bosses')
  const guesses = Object.fromEntries([['ceo', bosses.ceo] as const, ...Object.entries(bosses.team)].map(([id, boss]) => [id, { bossId: boss.id, skill }]))
  return weighVerdict(state, def, { assetId: def.id, analystId: strong.id, tick: state.tick, guesses, sure })
}
const withVerdict = (state: GameState, verdict: Verdict): GameState => ({ ...state, inquiries: { ...state.inquiries, verdicts: [verdict] } })
const sum = (moves: readonly number[]) => moves.reduce((total, move) => total + move, 0)

test('it takes an analyst and time, and a better one is closer to the truth and rightly surer', () => {
  expect(dig(withStaff(world, trader), 200).inquiries.verdicts).toEqual([])
  const soon = dig(withStaff(world, strong), 20)
  expect(soon.inquiries.verdicts).toEqual([])
  expect(Object.keys(soon.inquiries.work)).toEqual([strong.id])
  const getError = (person: typeof weak) => {
    const state = dig(withStaff(world, person), 1500)
    const errors = state.inquiries.verdicts.flatMap(({ assetId, guesses }) => {
      const bosses = state.companies[assetId]?.bosses
      return bosses && guesses.ceo ? [Math.abs(guesses.ceo.skill - bosses.ceo.skill)] : []
    })
    expect(errors.length).toBeGreaterThan(5)
    return sum(errors) / errors.length
  }
  expect(getError(strong)).toBeLessThan(getError(weak) / 2)
  expect(getSureness(strong)).toBeGreaterThan(getSureness(weak))
}, 30_000)

test('good new people are worth something, and nothing once the customers have come', () => {
  const fresh = withBosses(world, 95, 1.5)
  expect(sum(judgeAll(fresh, 95).moves.truth)).toBeGreaterThan(0.01)
  const old = withBosses(world, 95, 0.5)
  const crowd = sum(judgeAll(old, 95).moves.truth)
  expect(crowd).toBeLessThan(sum(judgeAll(fresh, 95).moves.truth))
  const usual = withBosses(world, BOSS_USUAL_SKILL, 1.5)
  expect(sum(judgeAll(usual, BOSS_USUAL_SKILL).moves.truth)).toBeCloseTo(0)
})

test('a wrong guess says something else than the truth, and who is not sure says less', () => {
  const state = withBosses(world, 20, 1.5)
  const { told, truth } = judgeAll(state, 95).moves
  expect(sum(told)).toBeGreaterThan(sum(truth))
  expect(Math.abs(getToldMove(judgeAll(state, 95, 0.2)))).toBeLessThan(Math.abs(sum(told)))
})

test('traders of the same account believe the analyst, and nobody else hears of it', () => {
  const state = withStaff(withBosses(world, 20, 1.5), strong, trader)
  const told = withVerdict(state, judgeAll(state, 95))
  const outlook = getOutlooks(told, mods)(def)
  expect(outlook.told.people).toBeGreaterThan(outlook.parts.people ?? 0)
  const opinions = Array.from({ length: 20 }, (_, i) => getOpinion({ ...told, tick: told.tick + i * 5000 }, trader, def, outlook, [], 60, true))
  const read = opinions.flatMap((opinion) => opinion.read.people ?? [])
  expect(read.length).toBeGreaterThan(10)
  for (const value of read) expect(value).toBeCloseTo(outlook.told.people ?? NaN)
  expect(getTipped(told, 'firm')(def.id)).toBe(true)
  expect(getVerdicts(told, 'elsewhere')).toBeNull()
  expect(getOutlooks(state, mods)(def).parts.people).toBe(0)
})

test('what an analyst knew is gone with the person, and with the analyst', () => {
  const state = withStaff(world, strong)
  const told = withVerdict(state, judgeAll(state, 80))
  expect(getCompanyPage(told, def.id)?.verdict?.grades.ceo).toBe('Outstanding')
  expect(getJudgedCompanies(told)).toHaveLength(1)
  const { bosses } = told.companies[def.id]!
  const stranger = { ...bosses!.ceo, id: 'stranger' }
  const replaced = { ...told, companies: { ...told.companies, [def.id]: { ...told.companies[def.id]!, bosses: { ...bosses!, ceo: stranger } } } }
  expect(getCompanyPage(replaced, def.id)?.verdict?.grades.ceo).toBeUndefined()
  expect(dig({ ...told, staff: [] }, 1).inquiries).toMatchObject({ verdicts: [], work: {} })
  setSwitchedOff(['feature:inquiries'])
  expect(getCompanyPage(told, def.id)?.verdict).toBeNull()
  expect(getOutlooks(told, mods)(def).parts.people).toBe(0)
})

test('a save keeps it, and broken ones load', () => {
  const state = dig(withStaff(world, strong), 150)
  expect(state.inquiries.verdicts.length).toBeGreaterThan(0)
  expect(migrateSave(JSON.parse(JSON.stringify(state)))?.inquiries).toEqual(state.inquiries)
  const load = (inquiries: unknown) => migrateSave(JSON.parse(JSON.stringify({ ...state, inquiries })))?.inquiries
  expect(load(undefined)).toMatchObject({ work: {}, verdicts: [] })
  const broken = load({ work: { a: 3, b: { assetId: 'gone', reason: 'x' } }, verdicts: [1, { assetId: 'gone', analystId: 'strong', moves: 'x' }] })
  expect(broken?.verdicts).toHaveLength(1)
  expect(dig({ ...state, inquiries: broken! }, 1).inquiries.verdicts).toEqual([])
})
