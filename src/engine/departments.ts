import {
  COURSE_APPEAL,
  DAYS_PER_YEAR,
  HIRE_COST,
  HIRING_HORIZON_DAYS,
  HIRING_INTERVAL_DAYS,
  HIRING_STEPS,
  SEVERANCE_COST,
  TICKS_PER_DAY,
  TRAINING_HORIZON_DAYS,
  TRAINING_INTERVAL_DAYS,
  WORKER_WAGE_ANNUAL,
} from '../data/config'
import { WORKER_TIERS } from '../data/workers'
import type {
  CompanyState,
  DepartmentId,
  DepartmentState,
  GameModifiers,
  GameState,
} from '../types/game'
import { getResults } from './company'
import { decide, type Option } from './decision'
import { changeWorkers, countWorkers } from './workforce'

/**
 * Departments all work the same way: the owner sets a budget, an officer decides
 * how to use it, and a resource does the work. The officer picks from options with
 * `decide`, so skill works as it does everywhere else.
 *
 * To add one, such as logistics or research, add its id to `DepartmentId` and an
 * entry to `DEPARTMENTS`. To remove one, delete both: nothing else names it, and
 * saves drop it. A company without the department just runs normally there.
 */
export interface Department {
  id: DepartmentId
  name: string
  /** What the officer does. */
  description: string
  /** Market days between two decisions. */
  everyDays: number
  /** What the officer could do now, worth in dollars. */
  getOptions: (
    state: GameState,
    company: CompanyState,
    department: DepartmentState,
  ) => Option<DepartmentPlan>[]
}

/** What changes when an option is picked. */
export interface DepartmentPlan {
  company: Partial<CompanyState>
  /** Paid from the department's fund. */
  spend: number
}

const HIRING_HORIZON_YEARS = HIRING_HORIZON_DAYS / DAYS_PER_YEAR
const TRAINING_HORIZON_YEARS = TRAINING_HORIZON_DAYS / DAYS_PER_YEAR

/** Takes on or lets go of workers as demand and costs change. Needs no budget. */
const hiring: Department = {
  id: 'hiring',
  name: 'Hiring',
  description: 'Keeps the number of workers in line with demand.',
  everyDays: HIRING_INTERVAL_DAYS,
  getOptions: (state, company) => {
    const { workers } = company
    if (!workers) return []
    const count = countWorkers(workers)
    const { profitAnnual } = getResults(state, company)
    return HIRING_STEPS.flatMap((step) => {
      const people = Math.max(1, Math.round(count * step))
      return [people, -Math.min(people, count)].map((change) => {
        const next = changeWorkers(workers, change)
        const gain = getResults(state, { ...company, workers: next }).profitAnnual - profitAnnual
        const wages = Math.abs(change) * WORKER_WAGE_ANNUAL
        const oneTime = wages * (change > 0 ? HIRE_COST : SEVERANCE_COST)
        return {
          choice: { company: { workers: next }, spend: 0 },
          value: gain * HIRING_HORIZON_YEARS - oneTime,
          scale: wages * HIRING_HORIZON_YEARS,
        }
      })
    })
  },
}

/** Uses its budget for courses that move workers up one tier. */
const training: Department = {
  id: 'training',
  name: 'Training',
  description: 'Spends the training budget on courses for workers.',
  everyDays: TRAINING_INTERVAL_DAYS,
  getOptions: (_state, { workers }, { fund }) => {
    if (!workers) return []
    return WORKER_TIERS.slice(1).flatMap((tier, index) => {
      const from = WORKER_TIERS[index]
      if (!from) return []
      const people = Math.min(workers[from.id] ?? 0, Math.floor(fund / tier.courseCost))
      if (people <= 0) return []
      const cost = people * tier.courseCost
      // Whoever gets more done saves the wages of the people who would do it otherwise.
      const savedWages = tier.output - from.output - (tier.wage - from.wage)
      const gain = people * savedWages * WORKER_WAGE_ANNUAL * TRAINING_HORIZON_YEARS
      return [
        {
          choice: {
            company: {
              workers: {
                ...workers,
                [from.id]: (workers[from.id] ?? 0) - people,
                [tier.id]: (workers[tier.id] ?? 0) + people,
              },
            },
            spend: cost,
          },
          value: gain - cost,
          scale: gain,
          temptation: index > 0 ? cost * COURSE_APPEAL : 0,
        },
      ]
    })
  },
}

export const DEPARTMENTS: readonly Department[] = [hiring, training]

/** Who leads a department. Once officers are people, look them up here. */
export const getOfficerSkill = ({ skill }: DepartmentState): number => skill

/**
 * Once per market day: budgets come in, and officers who have a decision due make it.
 * Companies take turns, so that not all of them decide on the same day.
 */
export function runDepartments(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const day = state.tick / TICKS_PER_DAY
  let { rngState } = state
  const changed: GameState['companies'] = {}

  for (const [index, [id, before]] of Object.entries(state.companies).entries()) {
    let company = before
    for (const { id: departmentId, everyDays, getOptions } of DEPARTMENTS) {
      const current = company.departments[departmentId]
      if (!current) continue
      const department = { ...current, fund: current.fund + current.budgetAnnual / DAYS_PER_YEAR }
      if ((day + index) % everyDays === 0) {
        const options = getOptions(state, company, department)
        const decision = decide(rngState, options, getOfficerSkill(department))
        rngState = decision.rngState
        if (decision.picked) {
          const { choice } = decision.picked
          department.fund = Math.max(0, department.fund - choice.spend)
          company = { ...company, ...choice.company }
        }
      }
      company = {
        ...company,
        departments: { ...company.departments, [departmentId]: department },
      }
    }
    if (company !== before) changed[id] = company
  }
  if (Object.keys(changed).length === 0) return state
  return { ...state, companies: { ...state.companies, ...changed }, rngState }
}
