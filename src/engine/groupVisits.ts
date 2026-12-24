import type { CompanyState, VisitTaskId } from '../types/game'
import { isFeatureOn } from './switches'

/**
 * Visits: the heads of a subsidiary help another company of the same group for a while.
 * Each kind of head brings something that nobody else can. The visits are kept by the
 * company that gets the help. Who goes where is in `groupVisitStage.ts`.
 */

export const getPlainCosts = ({ revenueAnnual, netMargin }: CompanyState): number =>
  revenueAnnual * (1 - netMargin)

/** How much a visitor changes at a company now, as a share. 0 without one. */
export const getVisitHelp = ({ visits }: CompanyState, taskId: VisitTaskId): number =>
  visits && isFeatureOn('groupVisits')
    ? (visits.find((visit) => visit.taskId === taskId && !visit.isOver)?.strength ?? 0)
    : 0

/** What a visitor saves on costs per year. */
export const getVisitSaving = (company: CompanyState): number => {
  const help = getVisitHelp(company, 'costTrick')
  return help > 0 ? help * getPlainCosts(company) : 0
}
