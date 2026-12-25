import { createEventsState } from '../src/engine/events'
import { INDUSTRIES_BY_ID } from '../src/data/industries'
import { ROLES } from '../src/data/roles'
import { OFFICE_TIERS } from '../src/data/offices'
import { STAFF_CANDIDATES } from '../src/data/staff'
import { setAccount } from '../src/engine/accounts'
import { foundCompany, setDepartmentBudget, type ActionResult } from '../src/engine/actions'
import { hireManager } from './grades'
import { getIndustry, getMainCompany } from '../src/engine/factory'
import { createTeam } from '../src/engine/plants'
import { getJobSeekers } from '../src/engine/recruits'
import { getPaths, getSkillTree } from '../src/engine/skillTree'
import { createStaffMember } from '../src/engine/staffMember'
import { createInitialState } from '../src/engine/state'
import type { GameState, StaffCandidate, StaffMember, StaffRole } from '../src/types/game'

/** Building blocks for the starting point of a variant. */

/** Share of what the lines of a test factory can make that customers order. */
const LINES_IN_USE = 0.93

/** From this level on, someone has the points for a whole branch with its mastery. */
export const BRANCH_LEVEL = 20

/** The largest office before the huge buildings, whose rent would ruin a firm that is only rich. */
export const LARGE_OFFICE =
  OFFICE_TIERS.find(({ id }) => id === 'institutional-trading-floor') ?? OFFICE_TIERS[0]

/** For steps that must work. A scenario that cannot be set up should fail loudly. */
export function unwrap(result: ActionResult): GameState {
  if (!result.ok) throw new Error(result.error)
  return result.state
}

/** A new game in which everyone who gets hired learns on their own, because these players never pick a skill. */
export const startGame = (seed: number): GameState => ({ ...createInitialState(seed), newLearnAlone: true })

export const withCash = (state: GameState, cash: number): GameState =>
  setAccount(state, { ...state.accounts.firm, cash })

export const createGame = (seed: number, cash: number): GameState =>
  withCash(startGame(seed), cash)

/** Someone with the same level in every skill and no traits, who works for free. */
export function createTestPerson(role: StaffRole, skill: number): StaffMember {
  const model = STAFF_CANDIDATES.find((candidate) => candidate.role === role)
  if (!model) throw new Error(`Nobody works as ${role}`)
  const id = `test-${role}`
  const skills = Object.fromEntries(Object.keys(model.skills).map((key) => [key, skill]))
  return createStaffMember({ ...model, id, name: id, skills, salaryPerMinute: 0, traits: [] })
}

/** Adds people for free and without looking at seats. They draw their wage. */
export const withStaff = (state: GameState, ...people: StaffMember[]): GameState => ({
  ...state,
  staff: [...state.staff, ...people],
})

/** The best traders and analysts on the job market, one role after the other, so teams are mixed. */
export function pickTeam(state: GameState, size: number): StaffCandidate[] {
  const people = getJobSeekers(state)
    .map(({ person }) => person)
    .filter(({ role }) => !ROLES[role].isPost)
  const byRole = new Map<StaffRole, StaffCandidate[]>()
  for (const person of people.sort((a, b) => b.hireCost - a.hireCost)) {
    byRole.set(person.role, [...(byRole.get(person.role) ?? []), person])
  }
  const team: StaffCandidate[] = []
  for (let i = 0; team.length < Math.min(size, people.length); i++) {
    for (const group of byRole.values()) {
      const person = group[i]
      if (person && team.length < size) team.push(person)
    }
  }
  return team
}

/**
 * Takes back every event and what it did to companies. An event is there for
 * the one tick in which it starts, which moves a price by far less than normal.
 */
export function withoutEvents(state: GameState, before: GameState): GameState {
  if (state.events.active.length === 0) return state
  const companies = Object.fromEntries(
    Object.entries(state.companies).map(([id, company]) => {
      const { revenueAnnual, netMargin } = before.companies[id] ?? company
      return [id, { ...company, revenueAnnual, netMargin }]
    }),
  )
  return { ...state, events: createEventsState(), companies }
}

export interface TestFactory {
  industryId: string
  lines: number
  tierId: string
  managerId: string
  /** For training, per year. */
  budget: number
}

/** A company with enough lines and customers from the first day. It still has to hire workers. */
export function createTestFactory(seed: number, test: TestFactory, firm = startGame(seed)): GameState {
  let state = unwrap(foundCompany(firm, test.industryId, 'Brightline'))
  const main = getMainCompany(state)
  if (!main) return state
  const { lines, tierId } = test
  const revenueAnnual = lines * getIndustry(main.factory).line.revenueAnnual * LINES_IN_USE
  const site = { id: 1, tierId, status: 'open' as const, permitTick: 0, lines, usedTo: lines, building: [], upgrades: [], team: createTeam() }
  const company = {
    ...main.company,
    revenueAnnual,
    demandAnnual: revenueAnnual,
    factory: { ...main.factory, sites: [site] },
  }
  state = { ...state, companies: { ...state.companies, [main.id]: company } }
  state = unwrap(hireManager(state, test.managerId))
  return unwrap(setDepartmentBudget(state, 'training', test.budget))
}

/** A line pays for itself in a few years, so this many loans in lines earn about what investors want to see. */
const LOANS_IN_LINES = 3.5

/** A company that is about to go public. From the first hall on that takes about two hours. */
export function createListingFactory(seed: number, industryId: string, firm = startGame(seed)): GameState {
  const industry = INDUSTRIES_BY_ID.get(industryId)
  const lines = industry ? Math.ceil((industry.foundingLoan * LOANS_IN_LINES) / industry.line.cost) : 0
  return createTestFactory(seed, { industryId, lines, tierId: 'plant', managerId: 'manager-raul', budget: 0 }, firm)
}

/**
 * Everything that one person of a role can do with the points for one branch: nothing,
 * or each way through each branch of the tree.
 */
export const getWaysToLearn = (role: string): { id: string; branch: string; name: string; perks: string[] }[] => [
  { id: 'none', branch: 'Nothing learned', name: 'Nothing learned', perks: [] },
  ...getSkillTree(role).branches.flatMap((branch) =>
    getPaths(branch).map((path) => {
      const ways = path.filter(({ choice }) => choice)
      return {
        id: [branch.id, ...ways.map(({ id }) => id)].join('-'),
        branch: branch.name,
        name: [branch.name, ...ways.map(({ name }) => name.toLowerCase())].join(', '),
        perks: path.map(({ id }) => id),
      }
    }),
  ),
]
