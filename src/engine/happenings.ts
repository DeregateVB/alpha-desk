import { HAPPENING_DAYS, TICKS_PER_DAY } from '../data/config'
import type { TabId, WorldId } from '../data/tabs'
import type { GameState } from '../types/game'
import { viewContributions, type ContributionView } from './influence'
import { getAssetLabel } from './listings'
import { isInWorld } from './worlds'

/**
 * What just happened, who did it and who helped, for the line on every tab. It only reads
 * what the stages wrote down. Another part of the game joins with one more source.
 */

export interface Happening {
  key: string
  tick: number
  text: string
  /** What it brought or cost. */
  money: number
  parts: ContributionView[]
  /** Where the player finds out more. */
  tab: TabId
}

type HappeningSource = (state: GameState, sinceTick: number) => Happening[]

const closedTrades: HappeningSource = (state, sinceTick) =>
  state.desk.trades.flatMap((trade): Happening[] => {
    const { tick, traderId, traderName, assetId, profit, parts = [] } = trade
    if (profit === null || tick < sinceTick) return []
    return [
      {
        key: `trade:${tick}:${traderId}:${assetId}`,
        tick,
        text: `${traderName} sold ${getAssetLabel(state, assetId).ticker}`,
        money: profit,
        parts: viewContributions(parts, traderName),
        tab: 'staff',
      },
    ]
  })

const HAPPENING_SOURCES: readonly HappeningSource[] = [closedTrades]

/** The one in this world that mattered most lately, so that the line can be read before it changes. */
export function getHappening(state: GameState, world: WorldId): Happening | null {
  // Always a whole stretch of days, or a new one would push out the last all the time.
  const stretch = HAPPENING_DAYS * TICKS_PER_DAY
  const end = Math.floor(state.tick / stretch) * stretch
  const recent = HAPPENING_SOURCES.flatMap((source) => source(state, end - stretch)).filter(
    ({ tick, tab }) => tick < end && isInWorld(tab, world),
  )
  return recent.reduce<Happening | null>(
    (best, next) => (!best || Math.abs(next.money) > Math.abs(best.money) ? next : best),
    null,
  )
}
