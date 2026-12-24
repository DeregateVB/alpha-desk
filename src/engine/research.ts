import {
  AGILE_BELOW,
  BRANCH_HEAD_START,
  FOUNDER_TALENT,
  RESEARCH_CATCH_UP,
  RESEARCH_HARDER,
  RESEARCH_MIN_SHARE,
  RESEARCH_PLAN_DAYS,
  RESEARCH_SHARE,
  RESEARCH_SIZE_COST,
  RESEARCH_YEARS,
  TICKS_PER_DAY,
} from '../data/config'
import { RESEARCH_SPEED } from '../data/skillCurves'
import type {
  CompanyState,
  GameModifiers,
  GameState,
  GoodId,
  GoodsState,
  ProductLine,
} from '../types/game'
import { readCurve } from './decision'
import { getVisitHelp } from './groupVisits'
import { getFactoryModifiers } from './keyPeople'
import { getManagementModifiers } from './management'
import { getControl } from './ownership'
import { hasManager } from './plants'
import { getUsualLevel } from './quality'

/**
 * How companies learn to make better products. What a level costs is counted in
 * years of usual research, so companies of any size can keep up. The officer who
 * spends the money is the research department in `departments.ts`.
 */

/**
 * What a company of this size usually spends on research per year. It is already part
 * of its normal costs, so only spending more or less changes the profit.
 */
export const getUsualResearch = ({ revenueAnnual, netMargin }: CompanyState): number =>
  RESEARCH_SHARE * Math.max(0, netMargin) * revenueAnnual

/** What research costs per year on top of the usual. Below 0 for a company that saves on it. */
export const getExtraResearch = (company: CompanyState): number =>
  ((company.departments.research?.effort ?? 1) - 1) * getUsualResearch(company)

/** Large companies are a little slower: more plants to change, more people to convince. */
const getSizeCost = ({ revenueAnnual }: CompanyState): number =>
  Math.max(0.5, 1 + RESEARCH_SIZE_COST * Math.log10(Math.max(1, revenueAnnual) / AGILE_BELOW))

/** Dollars until a line reaches its next level of technology. */
export function getResearchCost(
  goods: GoodsState,
  company: CompanyState,
  { goodId, share, technology }: ProductLine,
  officerSkill: number,
): number {
  // What most others know already can be learned from them.
  const known = Math.max(RESEARCH_CATCH_UP, technology / getUsualLevel(goods, goodId))
  const { researchPriceMult, catchUpPriceMult } = getFactoryModifiers(company.factory)
  const price =
    researchPriceMult *
    getManagementModifiers(company).researchPriceMult *
    (known < 1 ? known * catchUpPriceMult : 1)
  const years = RESEARCH_YEARS * technology ** RESEARCH_HARDER * price
  const speed = readCurve(RESEARCH_SPEED, officerSkill) * (1 + getVisitHelp(company, 'shareKnowHow'))
  return (years * Math.max(RESEARCH_MIN_SHARE, share) * getUsualResearch(company) * getSizeCost(company)) / speed
}

/** The level a new company starts with. `talent` from 0 to 1 is how much its founders know. */
export const getEntryLevel = (goods: GoodsState, goodId: GoodId, talent: number): number =>
  Math.max(1, Math.round(getUsualLevel(goods, goodId) * (0.4 + 0.6 * talent)))

/**
 * The level that a company starts another product with. What it learned from its own
 * products is a head start.
 */
export const getBranchLevel = (goods: GoodsState, { lines }: CompanyState, goodId: GoodId): number =>
  Math.max(
    getEntryLevel(goods, goodId, FOUNDER_TALENT),
    ...lines.map(({ technology }) => Math.round(technology * BRANCH_HEAD_START)),
  )

/**
 * Now and then every company decides how much research there should be. Leaders do as
 * they are: bold ones bet on it, and careful ones save. The player decides for the main
 * company. Nobody researches in a factory without a manager.
 */
export function planResearch(state: GameState, _dt: number, _mods: GameModifiers): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const day = state.tick / TICKS_PER_DAY
  const changed: GameState['companies'] = {}
  for (const [index, [id, company]] of Object.entries(state.companies).entries()) {
    if ((day + index) % RESEARCH_PLAN_DAYS !== 0) continue
    if (company.factory && !hasManager(company.factory)) continue
    const { departments, leader } = company
    const current = departments.research
    const effort =
      getControl(state.companies, id) !== 'main'
        ? 0.5 + (leader?.boldness ?? 0.5)
        : (current?.effort ?? 1)
    if (current?.effort === effort) continue
    const research = { skill: 50, budgetAnnual: 0, fund: 0, ...current, effort }
    changed[id] = { ...company, departments: { ...departments, research } }
  }
  if (Object.keys(changed).length === 0) return state
  return { ...state, companies: { ...state.companies, ...changed } }
}
