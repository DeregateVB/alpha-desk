/** What people want from life, and how far they are. Belongs to `lifeGoalStage.ts`. */

export type LifeGoalId =
  | 'expert' | 'bigWin' | 'streak' | 'earn' | 'rival' | 'mentor' | 'study'
  | 'raiseStar' | 'record' | 'together'

/** What the player thinks of it. Missing: they let the person be. */
export type GoalSupport = 'back' | 'aside'

export interface LifeGoal {
  goalId: LifeGoalId
  /** An industry, a person or a course. Null where the goal is about nothing else. */
  about: string | null
  /** Its name at that time, because people leave. */
  aboutName: string | null
  /** What was counted when they started, such as money earned until then. */
  start: number
  value: number
  target: number
  sinceTick: number
  /** They give up then. A race with a colleague is decided then. */
  endsTick: number
  /** Why they want it. */
  why: string
  support?: GoalSupport
  /** Since when it has to wait, if the player asked for that. */
  asideTick?: number
}

export interface LifeGoalPlan {
  /** Null while they enjoy the last one, or get over it. */
  goal: LifeGoal | null
  /** When they look for the next one. */
  nextTick: number
  /** How many they have reached. */
  reached: number
  /** How the last one still feels, added to the morale that they settle at. */
  mood: { amount: number; untilTick: number } | null
  /** Newest first. */
  past: { goalId: LifeGoalId; title: string; tick: number; isReached: boolean }[]
}

export interface LifeGoalsState {
  /** Own random numbers, apart from those of the market. */
  rngState: number
  /** By person. */
  people: Record<string, LifeGoalPlan>
}
