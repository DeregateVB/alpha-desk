import { HAPPENING_DAYS, TICKS_PER_DAY } from '../data/config'
import type { TabId, WorldId } from '../data/tabs'
import type { GameState } from '../types/game'
import { getMainCompany } from './factory'
import { viewContributions, type ContributionView } from './influence'
import { nameTraded } from './options'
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
    const { tick, traderId, traderName, assetId, profit, option, parts = [] } = trade
    if (profit === null || tick < sinceTick) return []
    return [
      {
        key: `trade:${tick}:${traderId}:${assetId}${option ?? ''}`,
        tick,
        text: `${traderName} sold ${nameTraded(getAssetLabel(state, assetId).ticker, option)}`,
        money: profit,
        parts: viewContributions(parts, traderName),
        tab: 'staff',
      },
    ]
  })

const bigOrders: HappeningSource = (state, sinceTick) =>
  (getMainCompany(state)?.factory.bigOrders.done ?? []).flatMap((order): Happening[] => {
    const { tick, siteId, customer, managerName, isInTime, profit, parts } = order
    if (tick < sinceTick) return []
    return [
      {
        key: `order:${tick}:${siteId}`,
        tick,
        text: `The order that ${managerName} got from ${customer} ${isInTime ? 'was ready in time' : 'came too late'}`,
        money: profit,
        parts: viewContributions(parts, managerName),
        tab: 'factory',
      },
    ]
  })

const costTricks: HappeningSource = (state, sinceTick) =>
  Object.entries(state.companies).flatMap(([id, { name, visits = [] }]) =>
    visits.flatMap((visit): Happening[] => {
      if (!visit.isOver || visit.untilTick < sinceTick || visit.saved === 0) return []
      return [
        {
          key: `visit:${id}:${visit.untilTick}`,
          tick: visit.untilTick,
          text: `${visit.name} of ${visit.fromName} showed ${name} how to save costs`,
          money: visit.saved,
          parts: [],
          tab: 'subsidiaries',
        },
      ]
    }),
  )

const workshopOrders: HappeningSource = (state, sinceTick) =>
  (state.startup?.results ?? []).flatMap(({ tick, personName, item, customer, profit }): Happening[] =>
    tick < sinceTick
      ? []
      : [
          {
            key: `workshop:${tick}:${personName}`,
            tick,
            text: `${personName} finished ${item} for ${customer}`,
            money: profit,
            parts: [],
            tab: 'factory',
          },
        ],
  )

const HAPPENING_SOURCES: readonly HappeningSource[] = [closedTrades, bigOrders, costTricks, workshopOrders]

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
