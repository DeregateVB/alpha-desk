import { expect, test } from 'vitest'
import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { GOODS_BY_ID } from '../src/data/goods'
import { INDUSTRIES } from '../src/data/industries'
import { KEY_GRADES, KEY_POSTS } from '../src/data/keyPeople'
import { MANAGER_GRADES } from '../src/data/managers'
import { SITE_TIERS } from '../src/data/sites'
import {
  applyForPermit,
  buyLines,
  closeOwnCompany,
  dismissKeyPerson,
  foundCompany,
  learnKeySkill,
  buildSections,
  repayLoan,
  resetKeySkillBranch,
  setDepartmentBudget,
  setKeySkillPlan,
  type ActionResult,
} from '../src/engine/actions'
import { hireKeyPerson, hireManager } from '../balance/grades'
import { getResults } from '../src/engine/company'
import { getBottleneck } from '../src/engine/companyEffects'
import { DEPARTMENTS } from '../src/engine/departments'
import { runDepartments } from '../src/engine/departmentStage'
import { runFactories } from '../src/engine/factoryStage'
import { getFactoryView } from '../src/engine/factoryView'
import { getFactoryCosts, getLeadership, getMainCompany } from '../src/engine/factory'
import { getHandledGrowth } from '../src/engine/growth'
import { getKeyCandidates } from '../src/engine/candidates'
import { changeKeyPerson, getFactoryModifiers, getKeyHireCost, getKeyPersonIn, getStartingSalary, MANAGER_SLOT } from '../src/engine/keyPeople'
import { getModifiers } from '../src/engine/modifiers'
import { getDutySkill } from '../src/engine/plants'
import { migrateSave } from '../src/engine/save'
import { getSkillTree } from '../src/engine/skillTree'
import { createInitialState } from '../src/engine/state'
import { changeWorkers, countWorkers, createWorkers } from '../src/engine/workforce'
import type { CompanyState, GameState } from '../src/types/game'
import { finishSections, runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}
const main = (state: GameState) => {
  const found = getMainCompany(state)
  if (!found) throw new Error('No company')
  return found
}
const cashOf = (state: GameState) => state.accounts[main(state).id]?.cash ?? NaN
const found = (industryId = 'food', seed = 3) =>
  unwrap(foundCompany(createInitialState(seed), industryId, 'Brightline'))

const [workshop] = SITE_TIERS

/** A workshop with three lines, but without a manager. */
function build(state = found()): GameState {
  state = unwrap(applyForPermit(state, 'workshop'))
  state = runDays(state, workshop.permitDays)
  state = finishSections(unwrap(buildSections(state, 1, 1)))
  state = unwrap(buyLines(state, 1, 3))
  return runDays(state, INDUSTRIES.find(({ id }) => id === 'food')?.line.buildDays ?? 0)
}

test('every industry has a good, and its loan pays for a site and a line', () => {
  for (const { id, goodId, foundingLoan, line, netMargin } of INDUSTRIES) {
    expect(GOODS_BY_ID.has(goodId), id).toBe(true)
    const site = SITE_TIERS.find(({ area }) => area >= line.area)
    if (!site) throw new Error(id)
    expect(foundingLoan, id).toBeGreaterThan(site.permitFee + site.cost + line.cost)
    expect(netMargin, id).toBeGreaterThan(0)
    expect(netMargin, id).toBeLessThan(1)
  }
  const ids = [...INDUSTRIES, ...SITE_TIERS, ...MANAGER_GRADES].map((entry) => entry.id)
  expect(new Set(ids).size).toBe(ids.length)
})

test('the company and the trading firm never share money', { tags: 'slow' }, () => {
  const start = createInitialState(3)
  const founded = found()
  expect(founded.accounts.firm).toEqual(start.accounts.firm)
  expect(cashOf(founded)).toBe(main(founded).factory.loan)
  const later = runDays(unwrap(hireManager(build(founded), 'manager-omar')), 60)
  expect(later.accounts.firm.cash).toBe(start.accounts.firm.cash)
  expect(foundCompany(founded, 'cars', 'Second').ok).toBe(false)
})

test('a site needs a permit first, and the permit takes time', { tags: 'slow' }, () => {
  const applied = unwrap(applyForPermit(found(), 'workshop'))
  expect(buildSections(applied, 1, 1).ok).toBe(false)
  expect(buildSections(runDays(applied, workshop.permitDays - 1), 1, 1).ok).toBe(false)
  const permitted = runDays(applied, workshop.permitDays)
  expect(permitted.journal.some(({ kind }) => kind === 'permitGranted')).toBe(true)
  const building = unwrap(buildSections(permitted, 1, 1))
  expect(buildSections(building, 1, 1).ok).toBe(false)
  expect(buyLines(building, 1, 1).ok).toBe(false)
  const open = runDays(building, workshop.sectionDays)
  expect(open.journal.some(({ kind }) => kind === 'siteBuilt')).toBe(true)
  expect(buildSections(open, 1, 1).ok).toBe(false)
  expect(buyLines(open, 1, 6)).toMatchObject({ ok: false, error: expect.stringContaining('5') })
  expect(buyLines(open, 1, 1.5).ok).toBe(false)
  // A car line does not fit into a workshop at all.
  expect(applyForPermit(found('cars'), 'workshop').ok).toBe(false)
})

test('nothing is sold until a manager hires workers', { tags: 'slow' }, () => {
  const idle = runDays(build(), 30)
  expect(getResults(idle, main(idle).company).revenueAnnual).toBe(0)
  expect(getBottleneck(main(idle).company)).toBe('workers')

  const busy = runDays(unwrap(hireManager(build(), 'manager-greta')), 200)
  const { company } = main(busy)
  expect(countWorkers(company.workers ?? {})).toBeGreaterThan(5)
  expect(getResults(busy, company).profitAnnual).toBeGreaterThan(0)
})

test('a company without any cash gets its first building, line and manager from the bank, and no second one', () => {
  const spendAll = (state: GameState): GameState => {
    const { id } = main(state)
    const account = state.accounts[id]
    return account ? { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 0 } } } : state
  }
  const land = spendAll(runDays(unwrap(applyForPermit(found(), 'workshop')), workshop.permitDays))
  const hall = finishSections(unwrap(buildSections(land, 1, 1)))
  expect(buildSections(hall, 1, 1).ok).toBe(false)
  expect(buyLines(hall, 1, 2).ok).toBe(false)
  expect(getFactoryView(hall)?.sites[0]?.maxBuy).toBe(1)
  expect(buyLines(unwrap(buyLines(hall, 1, 1)), 1, 1).ok).toBe(false)

  const broke = spendAll(build())
  const { id, factory } = main(broke)
  const led = unwrap(hireManager(broke, 'manager-greta'))
  expect(main(led).factory.loan).toBeGreaterThan(factory.loan)
  expect(led.accounts[id]?.cash).toBe(0)
  expect(hireManager(led, 'manager-omar').ok).toBe(false)
})

test('the result of each day reaches the account of the company', { tags: 'slow' }, () => {
  const before = runDays(unwrap(hireManager(build(), 'manager-greta')), 126)
  const after = runDays(before, 1)
  const oneDay = getResults(after, main(after).company).profitAnnual / 252
  // Hiring on that day would cost extra.
  expect(cashOf(after)).toBeLessThanOrEqual(cashOf(before) + oneDay + 1e-6)
  const later = runDays(before, 252)
  expect(cashOf(later)).toBeGreaterThan(cashOf(before))
})

test('interest that nobody can pay does not make the loan grow while the player is away', () => {
  const start = found()
  const { id, factory } = main(start)
  const broke = { ...start, accounts: { ...start.accounts, [id]: { ...start.accounts[id]!, cash: 0 } } }
  expect(runDays(broke, 20).companies[id]?.factory?.loan).toBe(factory.loan)
  const paying = runDays(start, 20)
  expect(cashOf(paying)).toBeLessThan(cashOf(start))
})

test('losses that cash cannot cover add to the loan', () => {
  let state = build()
  const { id } = main(state)
  const account = state.accounts[id]
  if (!account) throw new Error(id)
  state = { ...state, accounts: { ...state.accounts, [id]: { ...account, cash: 0 } } }
  const later = runDays(state, 5)
  expect(cashOf(later)).toBe(0)
  expect(main(later).factory.loan).toBeGreaterThan(main(state).factory.loan)
})

test('a better manager earns more in a large factory, and less than a cheap one in a small one', { tags: 'slow' }, () => {
  const profitWith = (managerId: string, lines: number) => {
    let sum = 0
    for (const seed of [1, 2, 3]) {
      let state = unwrap(hireManager(build(found('food', seed)), managerId))
      const { id, company, factory } = main(state)
      const size = lines / 3
      const grown = {
        ...company,
        revenueAnnual: company.revenueAnnual * size,
        demandAnnual: company.demandAnnual * size,
        factory: { ...factory, sites: factory.sites.map((site) => ({ ...site, lines, usedTo: lines })) },
      }
      state = { ...state, companies: { ...state.companies, [id]: grown } }
      // Only the managers' decisions matter here, so the rest of the game stands still.
      for (let day = 0; day < 200; day++) {
        state = { ...state, tick: state.tick + TICKS_PER_DAY }
        state = runDepartments(state, TICK_DT, getModifiers(state))
      }
      sum += getResults(state, main(state).company).profitAnnual
    }
    return sum
  }
  expect(profitWith('manager-viktor', 3)).toBeLessThan(profitWith('manager-omar', 3))
  expect(profitWith('manager-viktor', 90)).toBeGreaterThan(profitWith('manager-omar', 90))
})

test('every job has its own duties and people', () => {
  const duties = KEY_POSTS.flatMap((post) => post.duties)
  expect(new Set(duties).size).toBe(duties.length)
  const known = ['leadership', ...DEPARTMENTS.map(({ id }) => id)]
  for (const duty of duties) expect(known).toContain(duty)
  const people = [...MANAGER_GRADES, ...Object.values(KEY_GRADES).flat()]
  expect(new Set(people.map(({ id }) => id)).size).toBe(people.length)
  for (const { id } of KEY_POSTS) expect(KEY_GRADES[id]?.length, id).toBeGreaterThan(0)
  for (const id of Object.keys(KEY_GRADES)) expect(KEY_POSTS.some((post) => post.id === id)).toBe(true)
})

test('a key person takes over from the manager, costs a wage, and can go again', () => {
  expect(hireKeyPerson(build(), 'floor', 'floor-mei')).toMatchObject({ ok: false })
  const alone = unwrap(hireManager(build(), 'manager-raul'))
  const helped = unwrap(hireKeyPerson(alone, 'floor', 'floor-mei'))
  const skillOf = (state: GameState, duty: 'leadership' | 'hiring') =>
    getDutySkill(main(state).factory, duty) ?? NaN
  // Jobs on the side are done worse than the manager's own.
  expect(skillOf(alone, 'leadership')).toBeLessThan(50)
  expect(skillOf(helped, 'leadership')).toBe(main(helped).factory.sites[0]?.team.keyPeople.floor?.skill)
  expect(skillOf(helped, 'hiring')).toBe(skillOf(alone, 'hiring'))
  expect(getLeadership(main(helped).company)).toBeGreaterThan(getLeadership(main(alone).company))
  const best = getKeyCandidates(alone, 'floor').at(-1)
  if (!best) throw new Error('Nobody for the floor')
  expect(getFactoryCosts(main(helped).factory).keyPeople).toBeCloseTo(getStartingSalary(best, 'floor'))
  expect(cashOf(helped)).toBeCloseTo(cashOf(alone) - getKeyHireCost(best, 'floor'))

  expect(hireKeyPerson(helped, 'floor', 'floor-mei').ok).toBe(false)
  expect(hireKeyPerson(helped, 'floor', 'hiring-pia').ok).toBe(false)
  expect(main(unwrap(dismissKeyPerson(helped, 'floor'))).factory).toEqual(main(alone).factory)
  expect(dismissKeyPerson(alone, 'floor').ok).toBe(false)
})

test('a good hiring manager finds trained people, and a good training officer trains more', () => {
  expect(changeWorkers(createWorkers(10), 10, 0.5)).toMatchObject({ helper: 15, trained: 5 })
  const training = DEPARTMENTS.find(({ id }) => id === 'training')
  if (!training) throw new Error('No department')
  const state = unwrap(hireManager(build(), 'manager-omar'))
  const company = { ...main(state).company, workers: createWorkers(100) }
  const trainedBy = (skill: number) => {
    const department = { skill, budgetAnnual: 0, fund: 30_000 }
    const [option] = training.getOptions(state, company, department, skill)
    return option?.choice.company.workers?.trained ?? 0
  }
  expect(trainedBy(90)).toBeGreaterThan(trainedBy(20) * 1.5)
})

const [lead, other] = getSkillTree('floor').branches
if (!lead || !other) throw new Error('The tree of the floor manager needs two branches')

/** With a floor manager of some level. */
function employ(level: number): GameState {
  const state = unwrap(hireKeyPerson(unwrap(hireManager(build(), 'manager-omar')), 'floor', 'floor-mei'))
  const { id, company, factory } = main(state)
  const changed = changeKeyPerson(factory, 'floor', (person) => ({ ...person, level }))
  return { ...state, companies: { ...state.companies, [id]: { ...company, factory: changed } } }
}
const floorOf = (state: GameState) => getKeyPersonIn(main(state).factory, 'floor')
const managerOf = (state: GameState, siteId?: number) =>
  getKeyPersonIn(main(state).factory, MANAGER_SLOT, siteId)

test('key people gain levels at work, with more skill and a higher wage', () => {
  const state = unwrap(hireManager(build(), 'manager-omar'))
  const before = managerOf(state)
  const after = managerOf(runDays(state, 60))
  if (!before || !after) throw new Error('No manager')
  expect(after.level).toBeGreaterThan(before.level)
  expect(after.skill).toBeGreaterThan(before.skill)
  expect(after.salaryAnnual).toBeGreaterThan(before.salaryAnnual)
})

test('a learned step helps the whole factory, and the company pays to take it back', { tags: 'slow' }, () => {
  expect(learnKeySkill(employ(1), 'floor', lead.id).ok).toBe(false)
  expect(learnKeySkill(employ(5), 'floor', 'no-such-branch').ok).toBe(false)
  expect(learnKeySkill(employ(5), 'training', lead.id).ok).toBe(false)
  const state = employ(5)
  const learned = unwrap(learnKeySkill(state, 'floor', lead.id))
  expect(getLeadership(main(learned).company)).toBeGreaterThan(getLeadership(main(state).company))
  const plain = getFactoryModifiers(main(state).factory).workMult
  expect(getFactoryModifiers(main(learned).factory).workMult).toBeGreaterThan(plain)

  const { id } = main(learned)
  const account = learned.accounts[id]
  if (!account) throw new Error('No account')
  const withMoney = (cash: number) => ({ ...learned, accounts: { ...learned.accounts, [id]: { ...account, cash } } })
  expect(resetKeySkillBranch(withMoney(0), 'floor', lead.id).ok).toBe(false)
  const rich = withMoney(2_000_000)
  const reset = unwrap(resetKeySkillBranch(rich, 'floor', lead.id))
  expect(floorOf(reset)?.perks).toEqual([])
  expect(cashOf(reset)).toBe(cashOf(rich) - (floorOf(learned)?.salaryAnnual ?? NaN))
  expect(reset.accounts.firm).toEqual(learned.accounts.firm)
})

test('a plan spends the points of key people by itself, also later', () => {
  const planned = unwrap(setKeySkillPlan(employ(2), 'floor', [other.id, lead.id]))
  expect(floorOf(planned)?.perks).toEqual([other.steps[0]?.id])
  const state = unwrap(setKeySkillPlan(planned, MANAGER_SLOT, [getSkillTree(MANAGER_SLOT).branches[0]?.id ?? '']))
  expect(managerOf(runDays(state, 60))?.perks).toHaveLength(1)
})

/** One more day of the factory stage alone, with the company changed first. */
function nextDay(state: GameState, change: Partial<CompanyState>): CompanyState {
  const { id, company } = main(state)
  const companies = { ...state.companies, [id]: { ...company, ...change } }
  const next = { ...state, companies, tick: state.tick + TICKS_PER_DAY }
  return main(runFactories(next, TICK_DT, getModifiers(next))).company
}

test('customers only recommend a company that delivers', () => {
  const state = build()
  const demandAnnual = 1_000_000
  const delivers = nextDay(state, { demandAnnual, revenueAnnual: demandAnnual, workers: null })
  expect(delivers.demandAnnual).toBeGreaterThan(demandAnnual)
  // Ten times what its lines can make.
  const late = nextDay(state, { demandAnnual, revenueAnnual: 30_000_000, workers: null })
  expect(late.demandAnnual).toBe(demandAnnual)
})

test('a new line brings fewer customers to a company that has many', () => {
  const state = build()
  const { factory } = main(state)
  const [site] = factory.sites
  if (!site) throw new Error('No site')
  const building = [state.tick + TICKS_PER_DAY]
  const gain = (demandAnnual: number) => {
    // Nobody works here, so only the line brings customers.
    const change = { demandAnnual, revenueAnnual: demandAnnual }
    const next = nextDay(state, {
      ...change,
      factory: { ...factory, sites: [{ ...site, building }] },
    })
    return next.demandAnnual - demandAnnual
  }
  expect(gain(1_000_000)).toBeGreaterThan(gain(10_000_000) * 2)
  expect(gain(10_000_000)).toBeGreaterThan(0)
})

test('a better manager can handle more growth', { tags: 'slow' }, () => {
  const handledBy = (id: string) =>
    getHandledGrowth(main(unwrap(hireManager(build(), id))).company)
  expect(handledBy('manager-viktor')).toBeGreaterThan(handledBy('manager-omar') * 2)
  expect(handledBy('manager-omar')).toBeGreaterThan(getHandledGrowth(main(build()).company))
})

test('the loan can be paid back, a budget set, and the company closed', () => {
  let state = unwrap(hireManager(build(), 'manager-omar'))
  const { loan } = main(state).factory
  state = unwrap(repayLoan(state, 50_000))
  expect(main(state).factory.loan).toBe(loan - 50_000)
  expect(repayLoan(state, 1e12).ok).toBe(false)
  state = unwrap(setDepartmentBudget(state, 'training', 25_000))
  expect(main(state).company.departments.training?.budgetAnnual).toBe(25_000)
  expect(setDepartmentBudget(found(), 'training', 1).ok).toBe(false)

  const { id } = main(state)
  state = unwrap(closeOwnCompany(state))
  expect(getMainCompany(state)).toBeNull()
  expect(state.accounts[id]).toBeUndefined()
  expect(foundCompany(state, 'cars', 'Again').ok).toBe(true)
})

test('a factory survives a save, without what no longer exists', () => {
  const managed = unwrap(hireManager(build(), 'manager-omar'))
  const state = unwrap(buyLines(unwrap(hireKeyPerson(managed, 'hiring', 'hiring-pia')), 1, 1))
  const copy = JSON.parse(JSON.stringify(state))
  expect(migrateSave(copy)).toEqual(state)

  const { factory } = copy.companies[main(state).id]
  const { sites } = factory
  const { team } = sites[0]
  sites.push({ id: 2, tierId: 'moon-base', status: 'open', lines: 9 })
  team.manager.id = 'manager-gone'
  team.keyPeople.juggler = { id: 'a', name: 'A', skill: 5, salaryAnnual: 1 }
  // As in a save from before key people could learn, with one perk that is gone.
  delete team.manager.level
  team.keyPeople.hiring.perks = ['no-such-perk']
  const loaded = migrateSave(copy)
  if (!loaded) throw new Error('No save')
  const after = main(loaded).factory.sites[0]?.team
  expect(after?.manager).toMatchObject({ id: 'manager-gone', level: 1, role: MANAGER_SLOT })
  expect(after?.keyPeople.hiring?.perks).toEqual([])
  expect(Object.keys(after?.keyPeople ?? {})).toEqual(['hiring'])
  expect(main(loaded).factory.sites).toHaveLength(1)
  expect(getFactoryView(runDays(loaded, 5))?.lineCount).toBe(3)
})
