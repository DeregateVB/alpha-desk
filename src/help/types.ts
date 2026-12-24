import type { SwitchKind } from '../engine/switches'
import type { TabId } from '../data/tabs'
import type { GameState } from '../types/game'

/**
 * One thing that the game explains. Hints on hover show `short`, and the wiki shows all of
 * it, so both always say the same.
 */
export interface Topic {
  title: string
  /** One or two short sentences. This is the hint on hover. */
  short: string
  /** What the player should know besides. One entry per paragraph. */
  more?: readonly string[]
  /** The idea behind the numbers, one step each. Put values from `config.ts` in, never copies. */
  sums?: readonly string[]
  /** Everything of a registry, so that new entries show up by themselves. */
  list?: { title: string; entries: () => readonly TopicEntry[] }
  /** Values of the running game. */
  now?: (state: GameState) => readonly TopicValue[]
  /** The tab that shows it. Without that tab in the game, the topic is hidden too. */
  tab?: TabId
  /** The subtab in it. */
  page?: string
  /** The switch of what it explains, such as `feature:clients`. While that is off, the topic is hidden. */
  needs?: `${SwitchKind}:${string}`
  /** Ids of other topics. */
  related?: readonly string[]
}

export interface TopicEntry {
  name: string
  text: string
}

export interface TopicValue {
  label: string
  value: string
}
