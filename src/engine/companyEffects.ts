import { TROUBLE_PROFIT_COST, TROUBLE_REVENUE_COST } from '../data/config'
import type { CompanyState, DepartmentState, GoodId } from '../types/game'
import { getBossSavings } from './bosses'
import { getBrandPremium, getExtraMarketing } from './brand'
import { getChoiceEffects } from './eventChoices'
import { getExtraMoneyCosts } from './extraMoney'
import { getFactoryEffects } from './factory'
import { getFreightEffects } from './freight'
import { getVisitSaving } from './groupVisits'
import { getManagementCosts } from './management'
import { getExtraResearch } from './research'
import { getWorkerUse } from './workforce'
import { getSwitches, isFeatureOn, whenOn } from './switches'

/**
 * Everything that makes a company run better or worse than its plain business.
 * This is the modifier pipeline of a company: to connect a system, add a source.
 * A source returns nothing for a company that does not have the system.
 */
export interface CompanyEffects {
  /**
   * How much it can make, as a share of what it could sell. The weakest part of the
   * company sets the output, so the lowest one counts.
   */
  capacity: number
  /** What it can ask above the usual price. 0.02 = 2% more. They add up. */
  premium: number
  /** Extra costs per year, in dollars. They add up. */
  overheadAnnual: number
  /**
   * How much of an input it uses, as a share of normal, whatever its output is.
   * Several multiply. Inputs that are not listed follow the output.
   */
  inputUse: Readonly<Record<GoodId, number>>
}

export type CompanyEffectSource = (company: CompanyState) => Partial<CompanyEffects>

const workerEffects: CompanyEffectSource = getWorkerUse

const budgetEffects: CompanyEffectSource = ({ departments }) => ({
  overheadAnnual: Object.values(departments).reduce(
    (sum: number, { budgetAnnual }: DepartmentState) => sum + budgetAnnual,
    0,
  ),
})

/** Refunds, repairs and overtime, once customers have noticed that something is wrong. */
export const getTroubleCost = ({ trust, revenueAnnual, netMargin }: CompanyState): number =>
  (1 - trust) * revenueAnnual * (TROUBLE_PROFIT_COST * Math.max(0, netMargin) + TROUBLE_REVENUE_COST)

/** Everything that costs money now and passes. Investors know that. */
export const getPassingTrouble = (company: CompanyState): number =>
  getTroubleCost(company) + (isFeatureOn('trade') ? Math.max(0, company.trade?.lateAnnual ?? 0) : 0)

const troubleEffects: CompanyEffectSource = (company) => ({ overheadAnnual: getTroubleCost(company) })

/** Weighs on small companies. Whoever grows hardly notices it any more. */
const fixedCostEffects: CompanyEffectSource = ({ fixedCostsAnnual = 0 }) => ({
  overheadAnnual: fixedCostsAnnual,
})

const researchEffects: CompanyEffectSource = (company) => ({
  overheadAnnual: getExtraResearch(company),
})

/** Wages of the people who run a subsidiary, and what they make cheaper or dearer. */
const managementEffects: CompanyEffectSource = (company) => ({
  overheadAnnual: getManagementCosts(company),
})

/** What the head of finance of a listed company saves or wastes. */
const bossEffects: CompanyEffectSource = (company) => ({ overheadAnnual: -getBossSavings(company) })

const extraMoneyEffects: CompanyEffectSource = (company) => ({
  overheadAnnual: getExtraMoneyCosts(company),
})

/** Money that comes in counts as costs below zero, so results and stock prices include it. */
const groupEffects: CompanyEffectSource = ({ groupIncome }) => ({
  overheadAnnual: groupIncome ? -groupIncome.profit - groupIncome.supply - groupIncome.contracts : 0,
})

const tradeEffects: CompanyEffectSource = ({ trade }) => ({ overheadAnnual: trade?.lateAnnual ?? 0 })

/** What a head of production from another company of the group makes cheaper. */
const visitEffects: CompanyEffectSource = (company) => ({
  overheadAnnual: -getVisitSaving(company),
})

const brandEffects: CompanyEffectSource = (company) => ({
  premium: getBrandPremium(company),
  overheadAnnual: getExtraMarketing(company),
})

/** Plug integration after a takeover in here. */
const EFFECT_SOURCES = {
  workers: workerEffects,
  budgets: budgetEffects,
  research: researchEffects,
  brand: whenOn('brands', brandEffects, () => ({})),
  trouble: troubleEffects,
  fixedCosts: fixedCostEffects,
  factory: getFactoryEffects,
  management: managementEffects,
  bosses: whenOn('bosses', bossEffects, () => ({})),
  extraMoney: extraMoneyEffects,
  group: groupEffects,
  visits: visitEffects,
  eventChoice: getChoiceEffects,
  trade: whenOn('trade', tradeEffects, () => ({})),
} satisfies Record<string, CompanyEffectSource>

/** Sources that depend on how much is made in the end. They cannot limit it any more. */
const OUTPUT_EFFECT_SOURCES = {
  freight: getFreightEffects,
} satisfies Record<string, (company: CompanyState, output: number) => Partial<CompanyEffects>>

export type CompanyEffectSourceId = keyof typeof EFFECT_SOURCES

/**
 * What was combined before, by company. A company is replaced and never edited, so the same
 * one always gives the same answer, until a switch changes.
 */
const known = new WeakMap<CompanyState, { switches: ReturnType<typeof getSwitches>; effects: CompanyEffects }>()

export function getCompanyEffects(company: CompanyState): CompanyEffects {
  const switches = getSwitches()
  const last = known.get(company)
  if (last?.switches === switches) return last.effects
  const effects = combineEffects(company)
  known.set(company, { switches, effects })
  return effects
}

/** The only place where the effects on a company are combined. */
function combineEffects(company: CompanyState): CompanyEffects {
  let capacity = 1
  let premium = 0
  let overheadAnnual = 0
  const inputUse: Record<GoodId, number> = {}
  const add = (effects: Partial<CompanyEffects>) => {
    premium += effects.premium ?? 0
    overheadAnnual += effects.overheadAnnual ?? 0
    for (const [goodId, use] of Object.entries(effects.inputUse ?? {})) {
      inputUse[goodId] = (inputUse[goodId] ?? 1) * use
    }
  }
  for (const source of Object.values<CompanyEffectSource>(EFFECT_SOURCES)) {
    const effects = source(company)
    capacity = Math.min(capacity, effects.capacity ?? 1)
    add(effects)
  }
  capacity = Math.max(0, capacity)
  for (const source of Object.values(OUTPUT_EFFECT_SOURCES)) add(source(company, capacity))
  return { capacity, premium, overheadAnnual, inputUse }
}

/** What holds the company back, so the game can say what to improve. Null if nothing does. */
export function getBottleneck(company: CompanyState): CompanyEffectSourceId | null {
  let lowest = 1
  let bottleneck: CompanyEffectSourceId | null = null
  for (const [id, source] of Object.entries<CompanyEffectSource>(EFFECT_SOURCES)) {
    const { capacity = 1 } = source(company)
    if (capacity < lowest) [lowest, bottleneck] = [capacity, id as CompanyEffectSourceId]
  }
  return bottleneck
}
