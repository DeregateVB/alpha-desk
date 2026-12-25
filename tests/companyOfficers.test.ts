import { expect, test } from 'vitest'
import { DAYS_PER_YEAR } from '../src/data/config'
import { createCompany, getResults } from '../src/engine/company'
import { createInitialState } from '../src/engine/state'
import { createWorkers, getWorkersNeeded } from '../src/engine/workforce'
import type { CompanyState, GameState } from '../src/types/game'
import { runDays } from './helpers'

const makeCompany = (productId: string, change: Partial<CompanyState> = {}): CompanyState => ({
  ...createCompany('Test', { productId, revenueAnnual: 20_000_000, netMargin: 0.1 }),
  ...change,
})
const withCompany = (state: GameState, id: string, company: CompanyState): GameState => ({
  ...state,
  companies: { ...state.companies, [id]: company },
})
const get = (state: GameState, id: string): CompanyState => {
  const company = state.companies[id]
  if (!company) throw new Error(id)
  return company
}

/** Average profit per year of a company whose demand rises and falls, over some games. */
function runWithOfficer(skill: number, budgetAnnual: number, years = 2): number {
  const GAMES = 6
  let total = 0
  for (let seed = 1; seed <= GAMES; seed++) {
    const base = makeCompany('machines')
    const department = { skill, budgetAnnual, fund: 0 }
    let state = withCompany(createInitialState(seed), 'mine', {
      ...base,
      workers: createWorkers(Math.round(getWorkersNeeded(base))),
      departments: { hiring: { ...department, budgetAnnual: 0 }, training: department },
    })
    const steps = (years * DAYS_PER_YEAR) / 5
    for (let step = 0; step < steps; step++) {
      const demand = Math.floor(step / 12) % 2 === 0 ? 0.75 : 1.2
      const company = { ...get(state, 'mine'), revenueAnnual: base.revenueAnnual * demand }
      state = runDays(withCompany(state, 'mine', company), 5)
      total += getResults(state, get(state, 'mine')).profitAnnual / steps / GAMES
    }
  }
  return total
}

test('better officers earn the company clearly more', { tags: 'slow', timeout: 300_000 }, () => {
  const profits = [1, 20, 50, 99].map((skill) => runWithOfficer(skill, 100_000))
  profits.slice(1).forEach((profit, i) => expect(profit).toBeGreaterThan(profits[i] ?? 0))
})
