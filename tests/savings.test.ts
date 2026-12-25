import { hireModel } from '../balance/grades'
import { afterEach, describe, expect, it } from 'vitest'
import { EQUIPMENT } from '../src/data/equipment'
import { OFFICE_TIERS } from '../src/data/offices'
import { getApplicants } from '../src/engine/applicants'
import { createInitialState } from '../src/engine/state'
import { createTestFactory } from '../balance/setups'
import {
  addGoal,
  buyGoal,
  moveGoal,
  removeGoal,
  setGoalAutomatic,
  setLeaderSpending,
  setReserve,
  type ActionResult,
} from '../src/engine/actions'
import { getMainCompany } from '../src/engine/factory'
import { getInvestable, getSpendable } from '../src/engine/reserve'
import { migrateSave } from '../src/engine/save'
import { getSavings, getSavingsTotal } from '../src/engine/savings'
import { getSavingsView } from '../src/engine/savingsView'
import { setSwitchedOff } from '../src/engine/switches'
import type { GameState } from '../src/types/game'
import { runDays } from './helpers'

const unwrap = (result: ActionResult): GameState => {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

afterEach(() => setSwitchedOff())

const start = (cash = 10_000_000): { state: GameState; id: string } => {
  const state = createTestFactory(1, { industryId: 'car-parts', lines: 8, tierId: 'plant', managerId: 'manager-omar', budget: 0 })
  const id = getMainCompany(state)?.id ?? ''
  return { state: withCash(state, id, cash), id }
}

function withCash(state: GameState, id: string, cash: number): GameState {
  const account = state.accounts[id]
  if (!account) throw new Error('No company')
  return { ...state, accounts: { ...state.accounts, [id]: { ...account, cash } } }
}

const kinds = (state: GameState, id: string) => getSavings(state, id).goals.map(({ kind }) => kind)

describe('the savings list', () => {
  it('keeps the money for everything on it away from staff', () => {
    const { state, id } = start()
    expect(getSpendable(state, id)).toBe(10_000_000)
    let next = unwrap(addGoal(state, id, 'permit', ['hall', 'home']))
    next = unwrap(setReserve(next, id, { unit: 'money', size: 1_000_000 }))
    const total = getSavingsTotal(next, id)
    expect(total).toBeGreaterThan(0)
    expect(getSpendable(next, id)).toBeCloseTo(9_000_000 - total)
    expect(getSpendable(withCash(next, id, 1_000), id)).toBe(0)
    // The trading firm has nothing to do with it.
    expect(getInvestable(next, next.accounts.firm).cash).toBe(next.accounts.firm.cash)
  })

  it('never lets people who may spend everything touch it', { tags: 'slow' }, () => {
    const { state, id } = start(20_000_000)
    // Twice the customers that the lines can serve, so there is a good reason to build.
    const company = state.companies[id]
    if (!company?.factory) throw new Error('No company')
    const sites = company.factory.sites.map((site) => ({ ...site, usedTo: 50 }))
    const wanted = { ...company, demandAnnual: company.demandAnnual * 2, factory: { ...company.factory, sites } }
    const eager = unwrap(setLeaderSpending({ ...state, companies: { ...state.companies, [id]: wanted } }, 'home', 0.5))
    const isBuilt = (next: GameState) => next.journal.some(({ kind }) => kind === 'leaderBuilt')
    expect(isBuilt(runDays(eager, 200))).toBe(true)
    expect(isBuilt(runDays(unwrap(setReserve(eager, id, { unit: 'money', size: 1_000_000_000 })), 200))).toBe(false)
  })

  it('can be sorted and shortened, and gives its money to the top first', () => {
    const { state, id } = start()
    let next = unwrap(addGoal(state, id, 'permit', ['hall', 'home']))
    next = unwrap(addGoal(next, id, 'permit', ['workshop', 'home']))
    expect(addGoal(next, id, 'permit', ['workshop', 'home']).ok).toBe(false)
    const [first, second] = getSavings(next, id).goals
    if (!first || !second) throw new Error('The list is empty')
    expect(moveGoal(next, id, first.id, 'up').ok).toBe(false)
    next = unwrap(moveGoal(next, id, second.id, 'up'))
    const goals = getSavingsView(withCash(next, id, 1), 'company')?.goals ?? []
    expect(goals.map(({ goal, saved }) => [goal.id, saved])).toEqual([[second.id, 1], [first.id, 0]])
    next = unwrap(removeGoal(next, id, second.id))
    expect(getSavings(next, id).goals).toEqual([first])
  })

  it('buys what is ticked once the money is there, and only that', () => {
    const { state, id } = start()
    let next = unwrap(addGoal(state, id, 'permit', ['workshop', 'home']))
    next = unwrap(addGoal(next, id, 'permit', ['hall', 'home']))
    const sites = getMainCompany(next)?.factory.sites.length ?? 0
    expect(kinds(runDays(next, 3), id)).toHaveLength(2)
    next = unwrap(setGoalAutomatic(next, id, 1, true))
    expect(kinds(runDays(withCash(next, id, 0), 1), id)).toHaveLength(2)
    const bought = runDays(next, 3)
    expect(kinds(bought, id)).toHaveLength(1)
    expect(getMainCompany(bought)?.factory.sites).toHaveLength(sites + 1)
    expect(bought.journal.some(({ kind }) => kind === 'savedFor')).toBe(true)
    expect(getMainCompany(unwrap(buyGoal(next, id, 2)))?.factory.sites).toHaveLength(sites + 1)
  })

  it('drops what is done, and survives broken saves and its switch', () => {
    const { state, id } = start()
    const gone = { id: 7, kind: 'lines', args: [999, 1], isAutomatic: true }
    const next = { ...state, savings: { [id]: { goals: [gone] } } }
    expect(getSavingsTotal(next, id)).toBe(0)
    expect(kinds(runDays(next, 1), id)).toEqual([])
    const odd = { [id]: { goals: [{ kind: 'moon', args: [] }, { kind: 'permit', args: ['hall', 'home'] }, null] }, nobody: {} }
    const loaded = migrateSave(JSON.parse(JSON.stringify({ ...state, savings: odd })))
    expect(loaded && kinds(loaded, id)).toEqual(['permit'])
    expect(Object.keys(loaded?.savings ?? {})).toEqual([id])
    setSwitchedOff(['feature:savings'])
    expect(loaded && getSpendable(loaded, id)).toBe(10_000_000)
  })
})

describe('the savings list of the trading firm', () => {
  const FIRM = 'firm'
  const rich = () => withCash(createInitialState(1), FIRM, 100_000)

  it('saves for an office, gear and people, and buys them', () => {
    const { office } = rich()
    const next = OFFICE_TIERS[OFFICE_TIERS.findIndex(({ id }) => id === office.tierId) + 1]
    const gear = EQUIPMENT[0]
    const person = getApplicants(rich()).find(({ hireCost }) => hireCost > 0)
    if (!next || !gear || !person) throw new Error('Nothing to buy')
    let state = unwrap(addGoal(rich(), FIRM, 'office', [next.id]))
    state = unwrap(addGoal(state, FIRM, 'gear', [gear.id, 1]))
    state = unwrap(addGoal(state, FIRM, 'colleague', [person.id]))
    const total = next.cost + (gear.levels[0]?.cost ?? 0) + person.hireCost
    expect(getSpendable(state, FIRM)).toBeCloseTo(100_000 - total)
    expect(addGoal(state, FIRM, 'gear', [gear.id, 2]).ok).toBe(false)
    for (const { id } of getSavings(state, FIRM).goals) state = unwrap(buyGoal(state, FIRM, id))
    expect(state.office.tierId).toBe(next.id)
    expect(state.office.owned.map(({ itemId }) => itemId)).toEqual([gear.id])
    expect(state.staff.map(({ id }) => id)).toEqual([person.id])
    expect(kinds(runDays(state, 1), FIRM)).toEqual([])
  })

  it('lets traders work with the money until the firm can pay, so that a new firm never stands still', () => {
    const small = unwrap(hireModel(withCash(createInitialState(1), FIRM, 10_000), 'trader-mina-park'))
    const office = OFFICE_TIERS[1]
    const gear = EQUIPMENT[0]
    const cost = gear?.levels[0]?.cost
    if (!office || !gear || !cost) throw new Error('Nothing to buy')
    let state = unwrap(addGoal(small, FIRM, 'office', [office.id]))
    const { cash } = state.accounts.firm
    expect(getSpendable(state, FIRM)).toBe(cash)
    state = unwrap(addGoal(state, FIRM, 'gear', [gear.id, 1]))
    expect(getSpendable(state, FIRM)).toBe(cash - cost)
    expect(getSavingsView(state, 'firm')?.goals.map(({ isHeld }) => isHeld)).toEqual([false, true])
    expect(getSpendable(withCash(state, FIRM, office.cost + cost + 5), FIRM)).toBeCloseTo(5)
  })

  it('saves for a licence, and says who may spend the rest', () => {
    const hired = unwrap(hireModel(rich(), 'trader-mina-park'))
    const [spender] = getSavingsView(hired, 'firm')?.spenders ?? []
    expect(spender?.atMost).toBeGreaterThan(0)
    const saving = unwrap(addGoal(hired, FIRM, 'fund', []))
    const full = unwrap(setReserve(saving, FIRM, { unit: 'money', size: 1_000_000 }))
    expect(getSavingsView(full, 'firm')?.spenders).toEqual([])
    expect(unwrap(buyGoal(withCash(saving, FIRM, 100_000_000), FIRM, 1)).fund).toBeTruthy()
    // Neither world can save for something of the other.
    expect(addGoal(start().state, start().id, 'fund', []).ok).toBe(false)
  })
})
