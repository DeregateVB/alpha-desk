import { MAX_STAFF_LEVEL } from '../../src/data/config'
import { KEY_CANDIDATES, KEY_POSTS } from '../../src/data/keyPeople'
import { hireKeyPerson } from '../../src/engine/actions'
import { getIndustry, getMainCompany } from '../../src/engine/factory'
import { changeKeyPerson, MANAGER_SLOT } from '../../src/engine/keyPeople'
import { getSkillTree } from '../../src/engine/skillTree'
import { createWorkers, getWorkersNeeded } from '../../src/engine/workforce'
import type { CompanyState, GameState } from '../../src/types/game'
import { factoryProfit, factoryWorth } from '../measures'
import { growFactory } from '../players'
import { createTestFactory, unwrap, withoutEvents, type TestFactory } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'

const SMALL: TestFactory = {
  industryId: 'car-parts',
  lines: 4,
  tierId: 'workshop',
  managerId: 'manager-greta',
  budget: 0,
}
const LARGE: TestFactory = { ...SMALL, lines: 60, tierId: 'plant', managerId: 'manager-raul' }

/** Situations that a branch can be good or bad for. */
export interface Situation {
  /** Whose tree it is about. */
  slot: string
  label: string
  factory: TestFactory
  /** Fills every job with the third best person. Otherwise only the one it is about. */
  isStaffed?: boolean
  change?: (company: CompanyState) => CompanyState
  /** Quality that everyone else starts with. 1 if missing. */
  worldQuality?: number
}

/** So many customers that they are all in reach already. */
const fillMarket = (company: CompanyState): CompanyState => {
  if (!company.factory) return company
  const { marketAnnual } = getIndustry(company.factory)
  return { ...company, revenueAnnual: marketAnnual, demandAnnual: marketAnnual }
}
const wantMore = (company: CompanyState): CompanyState => ({
  ...company,
  demandAnnual: company.demandAnnual * 2.5,
})
const withTrained = (company: CompanyState): CompanyState => ({
  ...company,
  workers: {
    ...createWorkers(0),
    trained: Math.round(getWorkersNeeded(company) * 0.5),
    skilled: Math.round(getWorkersNeeded(company) * 0.35),
  },
})
const withQuality = (level: number) => (company: CompanyState): CompanyState => ({
  ...company,
  lines: company.lines.map((line) => ({ ...line, quality: level, technology: level })),
})

export const SITUATIONS: readonly Situation[] = [
  { slot: MANAGER_SLOT, label: 'small and alone', factory: SMALL },
  { slot: MANAGER_SLOT, label: 'staffed and growing', factory: { ...LARGE, lines: 20, tierId: 'hall' }, isStaffed: true },
  {
    slot: MANAGER_SLOT,
    label: 'staffed, full market',
    factory: { ...LARGE, industryId: 'clothing', lines: 160 },
    isStaffed: true,
    change: fillMarket,
  },
  { slot: 'floor', label: 'clothing', factory: { ...LARGE, industryId: 'clothing' } },
  { slot: 'floor', label: 'cars', factory: { ...LARGE, industryId: 'cars', lines: 5 } },
  { slot: 'hiring', label: 'hires a lot', factory: { ...LARGE, lines: 20 }, change: wantMore },
  { slot: 'hiring', label: 'steady', factory: { ...LARGE, industryId: 'clothing', lines: 160 }, change: (company) => withTrained(fillMarket(company)) },
  { slot: 'training', label: 'new workers', factory: { ...LARGE, budget: 100_000 } },
  { slot: 'training', label: 'trained workers', factory: { ...LARGE, budget: 100_000 }, change: withTrained },
  { slot: 'logistics', label: 'food, full market', factory: { ...LARGE, industryId: 'food', lines: 240 }, change: fillMarket },
  { slot: 'logistics', label: 'medicine, open market', factory: { ...LARGE, industryId: 'medicine', lines: 20 } },
  { slot: 'technology', label: 'ahead of all', factory: LARGE, change: withQuality(4) },
  { slot: 'technology', label: 'far behind', factory: LARGE, change: withQuality(4), worldQuality: 12 },
]

export function createSituation(seed: number, { slot, factory, isStaffed, change, worldQuality }: Situation): GameState {
  let state = createTestFactory(seed, factory)
  for (const { id } of KEY_POSTS) {
    const person = KEY_CANDIDATES[id]?.at(-2)
    if (person && (isStaffed || id === slot)) state = unwrap(hireKeyPerson(state, id, person.id))
  }
  const main = getMainCompany(state)
  if (!main || !change) return state
  const others = worldQuality
    ? Object.entries(state.companies).map(([id, company]) => [id, withQuality(worldQuality)(company)])
    : Object.entries(state.companies)
  return {
    ...state,
    companies: { ...Object.fromEntries(others), [main.id]: change(main.company) },
  }
}

/** At the highest level, so that nobody learns anything else. */
function teach(state: GameState, slot: string, perks: string[]): GameState {
  const main = getMainCompany(state)
  if (!main) return state
  const factory = changeKeyPerson(main.factory, slot, (person) => ({
    ...person,
    level: MAX_STAFF_LEVEL,
    perks,
  }))
  return { ...state, companies: { ...state.companies, [main.id]: { ...main.company, factory } } }
}

const groups = SITUATIONS.map((situation, i) => {
  const choices = [
    { id: 'none', name: 'Nothing learned', steps: [] as { id: string }[] },
    ...getSkillTree(situation.slot).branches,
  ]
  const variants = choices.map(
    ({ id, name, steps }): Variant => ({
      id: `${i}-${id}`,
      label: `${name}: ${situation.slot}, ${situation.label}`,
      create: (seed) =>
        teach(createSituation(seed, situation), situation.slot, steps.map((step) => step.id)),
      player: growFactory,
      world: withoutEvents,
    }),
  )
  return { situation, choices, variants }
})

/** Compares averages only. The table shows how close they are. */
const createCheck =
  (slot: string): Check =>
  (results) => {
    const own = groups.filter(({ situation }) => situation.slot === slot)
    const winners = own.map(({ choices, variants }) => {
      const averages = variants.map(({ id }) => mean(results(id, factoryWorth.id).filter(isNumber)))
      return choices[averages.indexOf(Math.max(...averages))]?.name ?? ''
    })
    const list = own.map(({ situation }, i) => `${winners[i]} (${situation.label})`).join(', ')
    return {
      verdict: new Set(winners).size === own.length ? 'ok' : 'problem',
      text: `Another branch is best in each situation of ${slot}: ${list}.`,
    }
  }

export const factoryTrees: Scenario = {
  id: 'factory-trees',
  question: 'Is every branch of the people in a factory the best choice somewhere, and none everywhere?',
  setup: 'One full branch each, no events. The player keeps buying lines.',
  years: 3,
  games: 8,
  variants: groups.flatMap(({ variants }) => variants),
  measures: [factoryWorth, factoryProfit],
  checks: [...new Set(SITUATIONS.map(({ slot }) => slot))].map(createCheck),
}
