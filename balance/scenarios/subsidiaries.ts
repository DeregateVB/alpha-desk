import { createCompany } from '../../src/engine/company'
import { getMainCompany } from '../../src/engine/factory'
import { CEO_ROLE, createManagement } from '../../src/engine/management'
import { withSupplier } from '../../src/engine/subsidiaries'
import type { GameState } from '../../src/types/game'
import { beats } from '../checks'
import { groupProfit, groupResult } from '../measures'
import { BRANCH_LEVEL, createTestFactory, getWaysToLearn, withoutEvents } from '../setups'
import { isNumber, mean } from '../statistics'
import type { Check, Scenario, Variant } from '../types'

/** A company that the player's own could take over. */
export interface Situation {
  id: string
  label: string
  goodId: string
  revenueAnnual: number
  netMargin: number
  /** What customers want, compared with what it sells. */
  demand: number
  isSupplier?: boolean
}

const RICH: Situation = {
  id: 'rich',
  label: 'large rival, good margin',
  goodId: 'cars',
  revenueAnnual: 250_000_000,
  netMargin: 0.18,
  demand: 2.5,
}
const THIN: Situation = {
  id: 'thin',
  label: 'rival, thin margin, no growth',
  goodId: 'cars',
  revenueAnnual: 60_000_000,
  netMargin: 0.05,
  demand: 1,
}
const SUPPLIER: Situation = {
  id: 'supplier',
  label: 'supplier',
  goodId: 'car-parts',
  revenueAnnual: 40_000_000,
  netMargin: 0.1,
  demand: 1.2,
  isSupplier: true,
}

export const SITUATIONS = [RICH, THIN, SUPPLIER]

const ID = 'test-subsidiary'

/** The CEO knows what `perks` say, and has no plan, so nobody learns anything else. */
export function createGroup(
  seed: number,
  situation: Situation,
  skill: number,
  perks: string[],
  traits?: string[],
): GameState {
  const { goodId, revenueAnnual, netMargin, demand } = situation
  const state = createTestFactory(seed, {
    industryId: 'cars',
    lines: 20,
    tierId: 'plant',
    managerId: 'manager-raul',
    budget: 0,
  })
  const main = getMainCompany(state)
  if (!main) return state
  const leader = { skill, boldness: 0.3 }
  const management = createManagement(ID, leader, 0, seed)
  const born = management.ceo
  const ceo = { ...born, level: BRANCH_LEVEL, perks, skillPlan: [], traits: traits ?? born.traits }
  const company = {
    ...createCompany('Test', { productId: goodId, revenueAnnual, netMargin }),
    demandAnnual: revenueAnnual * demand,
    ownerId: main.id,
    leader,
    management: { ...management, ceo },
  }
  const owner = situation.isSupplier ? withSupplier(main.company, goodId, ID) : main.company
  return { ...state, companies: { ...state.companies, [main.id]: owner, [ID]: company } }
}

const createVariant = (situation: Situation, skill: number, name = '', perks: string[] = []): Variant => ({
  id: `${situation.id}-${skill}-${name}`,
  label: `${situation.label}: CEO ${skill}${name && `, ${name}`}`,
  create: (seed) => createGroup(seed, situation, skill, perks),
  world: withoutEvents,
})

export const createSupplierGroup = (seed: number, skill: number): GameState =>
  createGroup(seed, SUPPLIER, skill, [])

const skills = [20, 50, 90].map((skill) => createVariant(SUPPLIER, skill))
const [poor, usual, great] = skills

const groups = SITUATIONS.map((situation) => ({
  situation,
  choices: getWaysToLearn(CEO_ROLE).slice(1).map(({ branch, name, perks }) => ({
    branch,
    variant: createVariant(situation, 60, name, perks),
  })),
}))

/** Compares averages only. The table shows how close they are. */
const everyBranchCounts: Check = (results) => {
  const winners = groups.map(({ choices }) => {
    const averages = choices.map(({ variant }) =>
      mean(results(variant.id, groupResult.id).filter(isNumber)),
    )
    return choices[averages.indexOf(Math.max(...averages))]?.branch ?? ''
  })
  const list = groups.map(({ situation }, i) => `${winners[i]} (${situation.label})`).join(', ')
  return {
    verdict: new Set(winners).size === groups.length ? 'ok' : 'problem',
    text: `Another branch of the CEO is best in each situation: ${list}.`,
  }
}

export const subsidiaries: Scenario = {
  id: 'subsidiaries',
  question: 'Does a good CEO make a subsidiary better, and is every branch of the CEO the best somewhere?',
  setup:
    'A car maker with 20 lines owns one other company from the first day. Its CEO picks the team. No events.',
  years: 5,
  games: 16,
  variants: [...skills, ...groups.flatMap(({ choices }) => choices.map(({ variant }) => variant))],
  measures: [groupResult, groupProfit],
  checks: [
    ...(poor && usual && great
      ? [
          beats(usual, poor, groupResult, 0, 'A usual CEO beats a poor one'),
          beats(great, usual, groupResult, 0, 'A great CEO beats a usual one'),
        ]
      : []),
    everyBranchCounts,
  ],
}
