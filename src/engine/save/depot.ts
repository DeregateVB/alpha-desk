import { DEPOT_RANGES } from '../../data/depot'
import type { Accounts, DepotPoint, DepotRecord, DepotState } from '../../types/game'
import { isRecord, toNumber, toRecord } from './raw'

/** The curves of the depot. A range that is gone from the game is dropped. */
export function hydrateDepot(raw: unknown, tick: number, accounts: Accounts): DepotState {
  const depot: Record<string, DepotRecord> = {}
  for (const [id, saved] of Object.entries(toRecord(raw))) {
    const stats = Object.hasOwn(accounts, id) ? accounts[id]?.stats : undefined
    if (!isRecord(saved) || !stats) continue
    const { realized, dividends } = toRecord(saved.counted)
    const curves = toRecord(saved.curves)
    depot[id] = {
      earned: toNumber(saved.earned, 0),
      counted: { realized: toNumber(realized, stats.realizedPnl), dividends: toNumber(dividends, stats.totalDividends) },
      curves: Object.fromEntries(DEPOT_RANGES.map((range) => [range.id, toPoints(curves[range.id], tick).slice(-range.points)])),
    }
  }
  return depot
}

/** Only points that follow each other in time. */
function toPoints(raw: unknown, tick: number): DepotPoint[] {
  const points: DepotPoint[] = []
  for (const entry of Array.isArray(raw) ? raw : []) {
    if (!Array.isArray(entry)) continue
    const [at, worth, gain] = [toNumber(entry[0], -1), toNumber(entry[1], -1), toNumber(entry[2], NaN)]
    if (at <= (points.at(-1)?.[0] ?? -1) || at > tick || worth < 0 || Number.isNaN(gain)) continue
    points.push([at, worth, gain])
  }
  return points
}
