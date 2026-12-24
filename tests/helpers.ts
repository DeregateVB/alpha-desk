import { TICK_DT, TICKS_PER_DAY } from '../src/data/config'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { createAccount, setAccount } from '../src/engine/accounts'
import { foundCompany } from '../src/engine/actions'
import { getMainCompany } from '../src/engine/factory'
import { createTeam } from '../src/engine/plants'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import { runTick } from '../src/engine/tick'
import type { GameState, StaffMember } from '../src/types/game'

export function runDays(state: GameState, days: number): GameState {
  for (let i = 0; i < days * TICKS_PER_DAY; i++) state = runTick(state, TICK_DT)
  return state
}

/** Adds a second pot of money that belongs to no system. */
export const withAccount = (state: GameState, id: string, cash: number): GameState =>
  setAccount(state, createAccount(id, id, cash))

/** Paths of numbers that are NaN or Infinity, which JSON would silently turn into null. */
export function findBrokenNumbers(value: unknown, path = ''): string[] {
  if (typeof value === 'number') return Number.isFinite(value) ? [] : [path]
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, entry]) => findBrokenNumbers(entry, `${path}.${key}`))
}

/** Everything that has been ordered for a site is there on the next day, without playing the wait. */
export function finishSections(state: GameState): GameState {
  const companies = Object.fromEntries(
    Object.entries(state.companies).map(([id, company]) => {
      const { factory } = company
      if (!factory) return [id, company]
      const sites = factory.sites.map((site) =>
        site.sections ? { ...site, sections: site.sections.map(() => state.tick) } : site,
      )
      return [id, { ...company, factory: { ...factory, sites } }]
    }),
  )
  return runDays({ ...state, companies }, 1)
}

/** A company of a sound size, without the way there: enough lines, workers and customers, and a usual brand. */
export function withCompany(revenueAnnual = 30_000_000): GameState {
  const founded = foundCompany(createInitialState(4), 'food', 'Brightline')
  if (!founded.ok) throw new Error(founded.error)
  const { state } = founded
  const main = getMainCompany(state)
  if (!main) throw new Error('No company')
  const { factory: _factory, brand: _brand, ...rest } = main.company
  const company = { ...rest, revenueAnnual, demandAnnual: revenueAnnual, workers: null }
  const factory = {
    ...main.factory,
    sites: [
      { id: 1, tierId: 'hall', status: 'open' as const, permitTick: 0, lines: 50, usedTo: 50, building: [], upgrades: [], team: createTeam() },
    ],
  }
  return { ...state, companies: { ...state.companies, ['own-0']: { ...company, factory } } }
}

/** Someone with the same level in every skill. */
export function createPerson(role: 'trader' | 'analyst', id: string, skill: number, accountId = 'firm'): StaffMember {
  const candidate = STAFF_CANDIDATES.find((c) => c.role === role)
  if (!candidate) throw new Error(role)
  const skills = Object.fromEntries(Object.keys(candidate.skills).map((key) => [key, skill]))
  return createStaffMember({ ...candidate, id, name: id, skills, salaryPerMinute: 0 }, accountId)
}

export const withStaff = (seed: number, ...staff: StaffMember[]): GameState => ({
  ...createInitialState(seed),
  staff,
})

/** Cash and shares of an account at the prices of today. */
export const getWorth = (state: GameState, accountId: string): number => {
  const account = state.accounts[accountId]
  const holdings = Object.entries(account?.holdings ?? {})
  return holdings.reduce(
    (sum, [id, { shares }]) => sum + shares * (state.assets[id]?.price ?? 0),
    account?.cash ?? 0,
  )
}
