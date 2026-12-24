import {
  CLEANER_WAGE_ANNUAL,
  CLEANING_INTERVAL_DAYS,
  CLEANING_STEPS,
  COURSE_APPEAL,
  DAYS_PER_YEAR,
  HIRE_COST,
  HIRING_HORIZON_DAYS,
  HIRING_INTERVAL_DAYS,
  HIRING_STEPS,
  LINE_PACES,
  LOGISTICS_INTERVAL_DAYS,
  OFFICER_CASH_SHARE,
  PRODUCTION_INTERVAL_DAYS,
  RESEARCH_HORIZON_YEARS,
  RESEARCH_INTERVAL_DAYS,
  SEVERANCE_COST,
  TICKS_PER_DAY,
  TRAINING_HORIZON_DAYS,
  TRAINING_INTERVAL_DAYS,
  WORKER_WAGE_ANNUAL,
} from '../data/config'
import { COURSE_PRICE, TRAINED_HIRES } from '../data/skillCurves'
import { WORKER_TIERS } from '../data/workers'
import type {
  CompanyState,
  DepartmentId,
  DepartmentState,
  GameModifiers,
  GameState,
} from '../types/game'
import { getResults } from './company'
import { getCleanersNeeded, settleConditions } from './conditions'
import { getCompanyEffects } from './companyEffects'
import { getFactoryModifiers } from './keyPeople'
import { decide, readCurve, type Option } from './decision'
import { getLineUpkeep } from './factory'
import { getFleetOptions, getFreightOptions } from './freight'
import { getDutySkill as getManagerSkill } from './management'
import { getDutySkill } from './plants'
import { getLineQuality, getQualityStrength } from './quality'
import { getResearchCost, getUsualResearch } from './research'
import { forkRng } from './rng'
import { capChance } from './stacking'
import { changeWorkers, countWorkers, getWorkersNeeded } from './workforce'
import { onlyOn } from './switches'
import { isTaskOn } from './staffTasks'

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
  /** For a budget that follows the size of the company. The owner picks an effort instead. */
  getUsualBudget?: (company: CompanyState) => number
  /** What the officer could do now, worth in dollars. */
  getOptions: (
    state: GameState,
    company: CompanyState,
    department: DepartmentState,
    /** Of the officer, for what skill does besides judging the options. */
    skill: number,
  ) => Option<DepartmentPlan>[]
}

/** What changes when an option is picked. */
export interface DepartmentPlan {
  company: Partial<CompanyState>
  /** Paid from the department's fund. */
  spend: number
  /** Paid by the company at once, if it has an account. */
  oneTimeCost?: number
  /** Only possible if the company can easily pay the one-time cost. */
  isOptional?: boolean
}

const HIRING_HORIZON_YEARS = HIRING_HORIZON_DAYS / DAYS_PER_YEAR
const TRAINING_HORIZON_YEARS = TRAINING_HORIZON_DAYS / DAYS_PER_YEAR

/** How many of the new people are trained already. */
export const getTrainedShare = ({ factory }: Pick<CompanyState, 'factory'>, skill: number): number =>
  capChance(readCurve(TRAINED_HIRES, skill) * getFactoryModifiers(factory).trainedHiresMult)

/** What a course costs, compared with its usual price. */
export const getCoursePrice = ({ factory }: Pick<CompanyState, 'factory'>, skill: number): number =>
  readCurve(COURSE_PRICE, skill) * getFactoryModifiers(factory).coursePriceMult

/** Takes on or lets go of workers as demand and costs change. Needs no budget. */
const hiring: Department = {
  id: 'hiring',
  name: 'Hiring',
  description: 'Keeps the number of workers in line with demand.',
  everyDays: HIRING_INTERVAL_DAYS,
  getOptions: (state, company, _department, skill) => {
    const { workers } = company
    if (!workers) return []
    const count = countWorkers(workers)
    // A new factory has nobody yet, so steps also follow the people it needs.
    const size = Math.max(count, getWorkersNeeded(company))
    const { profitAnnual } = getResults(state, company)
    const { hireCostMult } = getFactoryModifiers(company.factory)
    const trainedShare = getTrainedShare(company, skill)
    return HIRING_STEPS.flatMap((step) => {
      const people = Math.max(1, Math.round(size * step))
      return [people, -Math.min(people, count)].map((change) => {
        const next = changeWorkers(workers, change, trainedShare)
        const gain = getResults(state, { ...company, workers: next }).profitAnnual - profitAnnual
        const wages = Math.abs(change) * WORKER_WAGE_ANNUAL
        const oneTime = wages * (change > 0 ? HIRE_COST : SEVERANCE_COST) * hireCostMult
        return {
          choice: { company: { workers: next }, spend: 0, oneTimeCost: oneTime },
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
  getOptions: (_state, { workers, factory }, { fund }, skill) => {
    if (!workers) return []
    const priceLevel = getCoursePrice({ factory }, skill)
    return WORKER_TIERS.slice(1).flatMap((tier, index) => {
      const from = WORKER_TIERS[index]
      if (!from) return []
      const price = tier.courseCost * priceLevel
      const people = Math.min(workers[from.id] ?? 0, Math.floor(fund / price))
      if (people <= 0) return []
      const cost = people * price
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

/** Sets the pace of the lines. Faster makes more, but wears them out. */
const production: Department = {
  id: 'production',
  name: 'Production',
  description: 'Sets the pace of the lines.',
  everyDays: PRODUCTION_INTERVAL_DAYS,
  getOptions: (state, company) => {
    const { factory } = company
    if (!factory) return []
    // As if hiring keeps up. Otherwise both would wait for the other one to go first.
    const staffed = { ...company, workers: null }
    const { profitAnnual } = getResults(state, settleConditions(staffed))
    const scale = getLineUpkeep({ ...factory, pace: 1 }) * HIRING_HORIZON_YEARS
    return LINE_PACES.filter((pace) => pace !== factory.pace).map((pace) => {
      const change = { factory: { ...factory, pace } }
      const gain = getResults(state, settleConditions({ ...staffed, ...change })).profitAnnual - profitAnnual
      return {
        choice: { company: change, spend: 0 },
        value: gain * HIRING_HORIZON_YEARS,
        scale,
        // Lines at full speed look like success.
        temptation: pace > factory.pace ? scale : 0,
      }
    })
  },
}

/** Hires cleaners as the lines make dirt. Nobody has to ask for them. */
const cleaning: Department = {
  id: 'cleaning',
  name: 'Cleaning',
  description: 'Keeps the halls clean.',
  everyDays: CLEANING_INTERVAL_DAYS,
  getOptions: (state, company) => {
    const { factory } = company
    if (!factory) return []
    const getProfit = (cleaners: number) =>
      getResults(state, settleConditions({ ...company, factory: { ...factory, cleaners } }))
        .profitAnnual
    const profitAnnual = getProfit(factory.cleaners)
    const needed = getCleanersNeeded(factory)
    const steps = CLEANING_STEPS.map((step) => Math.max(1, Math.round(needed * step)))
    return [...new Set(steps)].flatMap((step) =>
      [step, -Math.min(step, factory.cleaners)]
        .filter((change) => change !== 0)
        .map((change) => {
          const cleaners = factory.cleaners + change
          return {
            choice: { company: { factory: { ...factory, cleaners } }, spend: 0 },
            value: (getProfit(cleaners) - profitAnnual) * HIRING_HORIZON_YEARS,
            scale: Math.abs(change) * CLEANER_WAGE_ANNUAL * HIRING_HORIZON_YEARS,
          }
        }),
    )
  },
}

/** Books trucks with the shipping partner, and buys own ones as far as the owner allows. */
const logistics: Department = {
  id: 'logistics',
  name: 'Logistics',
  description: 'Ships the goods. Books trucks of a partner and buys own ones.',
  everyDays: LOGISTICS_INTERVAL_DAYS,
  getOptions: (state, company) => {
    const { capacity } = getCompanyEffects(company)
    return [
      ...getFreightOptions(state, company, capacity).map((option) => ({
        ...option,
        choice: { company: { factory: option.choice }, spend: 0 },
      })),
      ...getFleetOptions(state, company, capacity).map(({ cost, ...option }) => ({
        ...option,
        choice: { company: { factory: option.choice }, spend: 0, oneTimeCost: cost, isOptional: true },
      })),
    ]
  },
}

/** Saves up for the next level of technology, and decides which product gets it. */
const research: Department = {
  id: 'research',
  name: 'Research',
  description: 'Works on better products. The usual amount is part of the normal costs.',
  everyDays: RESEARCH_INTERVAL_DAYS,
  getUsualBudget: getUsualResearch,
  getOptions: ({ goods, companies }, company, department, skill) => {
    if (!isTaskOn('nextLevel')) return []
    const profit = Math.max(0, company.netMargin) * company.revenueAnnual
    return company.lines.flatMap((line, index) => {
      const cost = getResearchCost(goods, company, line, skill)
      if (cost <= 0 || department.fund < cost) return []
      const better = { ...line, technology: line.technology + 1 }
      const quality = getLineQuality(companies, better)
      const gain = getQualityStrength(goods, { ...line, quality }) - getQualityStrength(goods, line)
      const value = gain * line.share * profit * RESEARCH_HORIZON_YEARS
      const lines = company.lines.with(index, better)
      // Nobody needs convincing that better is better, so it is only a question of which.
      return [{ choice: { company: { lines }, spend: cost }, value, scale: Math.abs(value) }]
    })
  },
}

export const DEPARTMENTS: readonly Department[] = [hiring, training, production, cleaning, logistics, research]

/**
 * How well a department is led. In a factory that follows from who has the job, and
 * elsewhere good leaders find good people.
 */
export const getOfficerSkill = (
  company: CompanyState,
  id: DepartmentId,
  { skill }: DepartmentState,
): number =>
  (company.factory && getDutySkill(company.factory, id)) ??
  (id === 'research' ? getManagerSkill(company, 'research') : null) ??
  company.leader?.skill ??
  skill

/**
 * Once per market day: budgets come in, and officers who have a decision due make it.
 * Companies take turns, so that not all of them decide on the same day.
 */
export function runDepartments(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const day = state.tick / TICKS_PER_DAY
  const fork = forkRng(state.rngState)
  let chance = fork.own
  const changed: GameState['companies'] = {}
  const accounts = { ...state.accounts }

  for (const [index, [id, before]] of Object.entries(state.companies).entries()) {
    let company = before
    for (const { id: departmentId, everyDays, getUsualBudget, getOptions } of onlyOn('department', DEPARTMENTS)) {
      const current = company.departments[departmentId]
      if (!current) continue
      const budgetAnnual = getUsualBudget
        ? (current.effort ?? 1) * getUsualBudget(company)
        : current.budgetAnnual
      const department = { ...current, fund: current.fund + budgetAnnual / DAYS_PER_YEAR }
      if ((day + index) % everyDays === 0) {
        const skill = getOfficerSkill(company, departmentId, department)
        const cash = Object.hasOwn(accounts, id) ? (accounts[id]?.cash ?? 0) : Infinity
        const options = getOptions(state, company, department, skill).filter(
          ({ choice }) =>
            !choice.isOptional || (choice.oneTimeCost ?? 0) <= cash * OFFICER_CASH_SHARE,
        )
        const decision = decide(chance, options, skill)
        chance = decision.rngState
        if (decision.picked) {
          const { choice } = decision.picked
          department.fund = Math.max(0, department.fund - choice.spend)
          company = { ...company, ...choice.company }
          const account = Object.hasOwn(accounts, id) ? accounts[id] : undefined
          if (account && choice.oneTimeCost) {
            accounts[id] = { ...account, cash: account.cash - choice.oneTimeCost }
          }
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
  return { ...state, accounts, companies: { ...state.companies, ...changed }, rngState: fork.rngState }
}
