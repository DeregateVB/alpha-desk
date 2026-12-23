import { WORKER_WAGE_ANNUAL } from '../data/config'
import { LABOR_ID } from '../data/goods'
import { WORKER_TIERS } from '../data/workers'
import type { CompanyState, Workforce } from '../types/game'
import type { CompanyEffects } from './companyEffects'
import { getLeadership } from './factory'
import { getRecipe } from './goods'

/** Facts about ordinary workers, who are only a number per tier. */

/** `count` people who were just hired. */
export const createWorkers = (count: number): Workforce => ({
  ...Object.fromEntries(WORKER_TIERS.map(({ id }) => [id, 0])),
  [WORKER_TIERS[0].id]: count,
})

export const countWorkers = (workers: Workforce): number =>
  Object.values(workers).reduce((sum, count) => sum + count, 0)

/** Newly hired people it takes to serve all demand. Follows the size of the business. */
export function getWorkersNeeded({ lines, revenueAnnual, netMargin }: CompanyState): number {
  let laborShare = 0
  for (const line of lines) {
    for (const { goodId, share } of getRecipe(line.goodId)) {
      if (goodId === LABOR_ID) laborShare += line.share * share
    }
  }
  return (revenueAnnual * Math.max(0, 1 - netMargin) * laborShare) / WORKER_WAGE_ANNUAL
}

/** What the workers can do and cost, in newly hired people. */
export function getWorkerTotals(workers: Workforce): { output: number; wages: number } {
  const totals = { output: 0, wages: 0 }
  for (const { id, output, wage } of WORKER_TIERS) {
    const count = workers[id] ?? 0
    totals.output += count * output
    totals.wages += count * wage
  }
  return totals
}

export function getWorkerUse(company: CompanyState): Partial<CompanyEffects> {
  if (!company.workers) return {}
  const needed = getWorkersNeeded(company)
  if (needed <= 0) return {}
  const { output, wages } = getWorkerTotals(company.workers)
  const done = output * getLeadership(company)
  return { capacity: done / needed, inputUse: { [LABOR_ID]: wages / needed } }
}

/** Hires at the lowest tier, and lets the newest go first. */
export function changeWorkers(workers: Workforce, change: number): Workforce {
  const next = { ...workers }
  const [lowest] = WORKER_TIERS
  if (change >= 0) return { ...next, [lowest.id]: (next[lowest.id] ?? 0) + change }
  let leaving = -change
  for (const { id } of WORKER_TIERS) {
    const gone = Math.min(leaving, next[id] ?? 0)
    next[id] = (next[id] ?? 0) - gone
    leaving -= gone
  }
  return next
}
