import type { FeatureId } from '../src/data/features'
import type { TabId } from '../src/data/tabs'
import type { TopicId } from '../src/help'
import type { TopicEntry } from '../src/help/types'

/** How far a point is. `STATES` in `states.ts` has the words and colours. */
export type PointState = 'game' | 'building' | 'planned' | 'idea'

/** When in a long game something matters. */
export type Phase = 'early' | 'middle' | 'late'

/** What the review of the whole game says about a point. */
export interface Review {
  /** `watch`: the player only looks on. `click`: clicks that need no thought. */
  kind: 'watch' | 'click'
  phase: Phase
  /** What is wrong today. */
  why: string
  /** What would help. A suggestion until Peter agrees. */
  fix: string
}

/**
 * One point of the map. Its place follows from its number alone, so 2.3.1 is under 2.3.
 * A number never changes and is never used twice, because Peter talks about points by number.
 */
export interface MapPoint {
  no: string
  is: PointState
  /** Peter asked for it. Anything else that is not in the game is a proposal by Claude. */
  wish?: true
  /** Left out: the title of the topic. */
  name?: string
  /** Left out: the hint of the topic. */
  text?: string
  /** The page of the wiki about it. Its words and its list are read from there. */
  topic?: TopicId
  feature?: FeatureId
  tab?: TabId
  /** The label of a group in `switchList.ts`. Its entries are listed if nothing else is. */
  group?: string
  /** Everything of a registry, so that new entries show up by themselves. */
  entries?: () => readonly TopicEntry[]
  review?: Review
}
