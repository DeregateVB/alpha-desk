import type { AccountId, GameState, GoalArg } from '../types/game'

/** One kind of thing that the player can save for. */
export interface GoalKindDefinition {
  /**
   * What it is and what it costs today. Null once it is done or cannot be had any more, and
   * then it leaves the list by itself. It may be too early to buy it, such as lines for a
   * site that is still being built.
   */
  read: (
    state: GameState,
    accountId: AccountId,
    args: readonly GoalArg[],
  ) => { label: string; cost: number } | null
}
