import {
  LOGISTICS_FIRM_DEMAND,
  LOGISTICS_FIRM_FEE,
  LOGISTICS_FIRM_MARGIN,
  LOGISTICS_FIRM_TRUCKS,
  TRUCK_COST_ANNUAL,
  TRUCK_PRICE,
} from '../data/config'
import { TRANSPORT_ID } from '../data/goods'
import type { CompanyId, CompanyState, GameState } from '../types/game'
import { getMainCompany } from './factory'
import { createSubsidiary } from './newSubsidiary'
import { getSubsidiaries } from './subsidiaries'

/**
 * The player's company can turn its own trucks into a logistics firm. From then on it is
 * a normal subsidiary with a CEO: it ships for others too, grows like any company, and
 * its owner gets what it earns and pays less. In return the owner loses its cheap trucks.
 */

/** Trucks that the firm would start with, or why there cannot be one now. */
export function getLogisticsFirmPlan(state: GameState): { trucks: number; problem: string | null } {
  const trucks = getMainCompany(state)?.factory.fleet.trucks ?? 0
  const existing = getSubsidiaries(state).find(({ company }) =>
    company.lines.some(({ goodId }) => goodId === TRANSPORT_ID),
  )
  let problem: string | null = null
  if (existing) problem = `${existing.company.name} already ships for you.`
  else if (trucks < LOGISTICS_FIRM_TRUCKS) {
    problem = `It takes ${LOGISTICS_FIRM_TRUCKS} trucks of your own to start a logistics firm.`
  }
  return { trucks, problem }
}

export function createLogisticsFirm(state: GameState, id: CompanyId, trucks: number): CompanyState {
  const revenueAnnual = trucks * TRUCK_COST_ANNUAL
  const profile = { productId: TRANSPORT_ID, revenueAnnual, netMargin: LOGISTICS_FIRM_MARGIN }
  const cost = trucks * TRUCK_PRICE + LOGISTICS_FIRM_FEE
  return {
    ...createSubsidiary(state, id, 'Own Logistics', profile, cost),
    demandAnnual: revenueAnnual * LOGISTICS_FIRM_DEMAND,
  }
}
