import { afterEach, expect, test } from 'vitest'
import { createSupplierGroup } from '../balance/scenarios/subsidiaries'
import { TICKS_PER_DAY, VISIT_COSTS, VISIT_DAYS, VISITS_KEPT } from '../src/data/config'
import { getCompanyEffects } from '../src/engine/companyEffects'
import { getMainCompany } from '../src/engine/factory'
import { getVisitHelp } from '../src/engine/groupVisits'
import { runGroupVisits } from '../src/engine/groupVisitStage'
import { getHandledGrowth } from '../src/engine/growth'
import { createKeyPerson } from '../src/engine/keyPeople'
import { getModifiers } from '../src/engine/modifiers'
import { getResearchCost } from '../src/engine/research'
import { migrateSave } from '../src/engine/save'
import { getGroupView } from '../src/engine/subsidiaryView'
import { setSwitchedOff } from '../src/engine/switches'
import type { CompanyState, GameState, GroupVisit, VisitTaskId } from '../src/types/game'

afterEach(() => setSwitchedOff())

const ID = 'test-subsidiary'
const POSTS = ['group-operations', 'group-staff', 'group-research']

const main = (state: GameState): CompanyState => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found.company
}

function start(skill: number, posts = POSTS): GameState {
  const state = createSupplierGroup(1, 60)
  const company = state.companies[ID]
  if (!company?.management) throw new Error('No subsidiary')
  const team = Object.fromEntries(
    posts.map((id) => [id, createKeyPerson({ id: `${id}-1`, name: id, skill, salaryAnnual: 0 }, id)]),
  )
  const management = { ...company.management, team }
  return { ...state, companies: { ...state.companies, [ID]: { ...company, management } } }
}

/** Only the visits move on. `look` sees every day. */
function run(state: GameState, days: number, look: (state: GameState) => void = () => {}): GameState {
  for (let day = 0; day < days; day++) {
    state = runGroupVisits({ ...state, tick: state.tick + TICKS_PER_DAY }, 0.05, getModifiers(state))
    look(state)
  }
  return state
}

const countVisitDays = (state: GameState, days: number): number => {
  let count = 0
  run(state, days, (now) => {
    count += (main(now).visits ?? []).filter(({ isOver }) => !isOver).length
  })
  return count
}

const visit = (taskId: VisitTaskId, strength: number): GroupVisit => ({
  taskId,
  personId: 'x',
  name: 'X',
  fromName: 'Y',
  untilTick: 1_000,
  strength,
  saved: 0,
  isOver: false,
})

test('better heads help more often, and weak ones too', () => {
  const weak = countVisitDays(start(15), 3_000)
  expect(weak).toBeGreaterThan(0)
  expect(countVisitDays(start(90), 3_000)).toBeGreaterThan(weak)
})

test('a vacant job is done by the CEO, who never travels', () => {
  expect(countVisitDays(start(90, []), 2_000)).toBe(0)
})

test('one of a kind at a time, and they go home again', () => {
  const state = run(start(90), 3_000, (now) => {
    const here = (main(now).visits ?? []).filter(({ isOver }) => !isOver)
    expect(new Set(here.map(({ taskId }) => taskId)).size).toBe(here.length)
    for (const { untilTick } of here) expect(untilTick - now.tick).toBeLessThanOrEqual(VISIT_DAYS * TICKS_PER_DAY)
  })
  const over = (main(state).visits ?? []).filter(({ isOver }) => isOver)
  expect(over.length).toBeLessThanOrEqual(VISITS_KEPT)
  expect(over.some(({ saved }) => saved > 0)).toBe(true)
})

test('each kind changes what it says', () => {
  const state = start(50)
  const plain = main(state)
  const helped = (taskId: VisitTaskId, strength: number) => ({ ...plain, visits: [visit(taskId, strength)] })
  const costs = plain.revenueAnnual * (1 - plain.netMargin)
  expect(getCompanyEffects(plain).overheadAnnual - getCompanyEffects(helped('costTrick', VISIT_COSTS)).overheadAnnual).toBeCloseTo(costs * VISIT_COSTS, 0)
  expect(getHandledGrowth(helped('lendTeam', 0.4)) / getHandledGrowth(plain)).toBeCloseTo(1.4)
  const [line] = plain.lines
  if (!line) throw new Error('No line')
  expect(getResearchCost(state.goods, helped('shareKnowHow', 0.4), line, 50) * 1.4).toBeCloseTo(
    getResearchCost(state.goods, plain, line, 50),
  )
})

test('visits can be switched off, are shown and are saved', () => {
  let state = start(90)
  while (!main(state).visits?.some(({ isOver }) => !isOver)) state = run(state, 1)
  expect(getGroupView(state)?.visits.length).toBeGreaterThan(0)
  const loaded = migrateSave(JSON.parse(JSON.stringify(state)))
  expect(loaded && main(loaded).visits).toEqual(main(state).visits)
  const [first] = main(state).visits ?? []
  if (!first) throw new Error('No visit')
  setSwitchedOff(['feature:groupVisits'])
  expect(getVisitHelp(main(state), first.taskId)).toBe(0)
  setSwitchedOff([`task:${first.taskId}`])
  const others = run(start(90), 1_000, (now) => {
    expect((main(now).visits ?? []).every(({ taskId }) => taskId !== first.taskId)).toBe(true)
  })
  expect(others.tick).toBeGreaterThan(0)
})
