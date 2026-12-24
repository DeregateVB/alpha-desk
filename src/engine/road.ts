import type { TabId, WorldId } from '../data/tabs'
import type { GameState } from '../types/game'
import { COMPANY_ROAD } from './companyRoad'
import { isFeatureOn } from './switches'

/**
 * The road into the game: a next goal and the one behind it. It only suggests. Nothing waits
 * for a step, a player who goes another way simply passes some of them, and it ends after the
 * beginning. This frame knows no world: a road is a list of steps, and `ROADS` says which has one.
 */

export interface RoadStep {
  id: string
  title: string
  /** Why it is worth doing, for someone who has never seen it. */
  why: string
  tab: TabId
  /** Read from the game, so that nothing about a road has to be saved. */
  isDone: (state: GameState) => boolean
  /** From 0 to 1, for steps that take a while. Null: nothing to show now. */
  getProgress?: (state: GameState) => number | null
}

const ROADS: Partial<Record<WorldId, readonly RoadStep[]>> = {
  company: COMPANY_ROAD,
}

export interface RoadView {
  now: Pick<RoadStep, 'id' | 'title' | 'why' | 'tab'> & { progress: number | null }
  /** Null: the road ends after this one. */
  then: Pick<RoadStep, 'id' | 'title'> | null
  number: number
  count: number
  isHidden: boolean
}

/** Null without a road, or once it is over. Whatever lies before the last finished step is passed. */
export function getRoadView(state: GameState, world: WorldId): RoadView | null {
  const steps = isFeatureOn('road') ? ROADS[world] : undefined
  if (!steps) return null
  const index = steps.findLastIndex(({ isDone }) => isDone(state)) + 1
  const step = steps[index]
  if (!step) return null
  const { id, title, why, tab, getProgress } = step
  const behind = steps[index + 1]
  return {
    now: { id, title, why, tab, progress: getProgress?.(state) ?? null },
    then: behind ? { id: behind.id, title: behind.title } : null,
    number: index + 1,
    count: steps.length,
    isHidden: state.hiddenRoads.includes(world),
  }
}
