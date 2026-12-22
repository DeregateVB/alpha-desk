import type { AssetId, AssetState, GameModifiers, GameState } from '../types/game'
import { getInstalledLevels, getOfficeTier } from './office'

/** Running costs per minute at 1x. */
export interface UpkeepBreakdown {
  salaries: number
  rent: number
  /** Installed equipment only. */
  equipment: number
  total: number
}

export function getUpkeepBreakdown(state: GameState): UpkeepBreakdown {
  const salaries = state.staff.reduce((sum, member) => sum + member.salaryPerMinute, 0)
  const rent = getOfficeTier(state).rentPerMinute
  const equipment = getInstalledLevels(state).reduce((sum, level) => sum + level.upkeepPerMinute, 0)
  return { salaries, rent, equipment, total: salaries + rent + equipment }
}

/**
 * Charges salaries, rent and equipment upkeep every tick. Dividends that have built up pay first,
 * before DRIP or cash gets them, then cash pays. So at 100% coverage or more,
 * running costs hardly touch cash. What is left becomes a debt that lowers morale.
 */
export function processUpkeep(state: GameState, dt: number, _mods: GameModifiers): GameState {
  const minutes = dt / 60
  const due = state.upkeep.unpaid + getUpkeepBreakdown(state).total * minutes
  if (due <= 0) return state

  let accrued = 0
  for (const asset of Object.values(state.assets)) accrued += asset.accruedDividend
  const fromDividends = Math.min(accrued, due)
  const fromCash = Math.min(Math.max(0, state.cash), due - fromDividends)

  return {
    ...state,
    cash: state.cash - fromCash,
    assets: fromDividends > 0 ? takeDividends(state.assets, fromDividends / accrued) : state.assets,
    upkeep: {
      unpaid: Math.max(0, due - fromDividends - fromCash),
      paidFromDividends: state.upkeep.paidFromDividends + fromDividends,
      paidFromCash: state.upkeep.paidFromCash + fromCash,
    },
    stats: { ...state.stats, totalDividends: state.stats.totalDividends + fromDividends },
    staff: state.staff.map((member) => ({
      ...member,
      record: {
        ...member.record,
        salary: member.record.salary + member.salaryPerMinute * minutes,
      },
    })),
  }
}

/** Takes the same share from every asset, so none is drained first. */
function takeDividends(
  assets: Readonly<Record<AssetId, AssetState>>,
  share: number,
): Record<AssetId, AssetState> {
  const next: Record<AssetId, AssetState> = {}
  for (const [id, asset] of Object.entries(assets)) {
    next[id] = { ...asset, accruedDividend: asset.accruedDividend * (1 - share) }
  }
  return next
}
