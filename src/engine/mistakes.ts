import { DESK_HURDLE, MAX_SKILL, MISTAKE_HALF, MISTAKE_SKILL, MISTAKE_TRAP, SMALLEST_MISTAKE } from '../data/config'
import { MISTAKES } from '../data/mistakes'
import { MISTAKE_INSIGHT } from '../data/skillCurves'
import type { DeskPosition, GameState, Mistake, TradeThought } from '../types/game'
import { readCurve } from './curve'
import { hashText, nextUniform } from './rng'
import { isFeatureOn } from './switches'

/**
 * What traders learn from trades that were a mistake. Only what they got wrong when they bought
 * counts, so bad luck teaches nothing, and a mistake that made money still is one. How often someone learned from each thing is all that is
 * kept, and what it is worth follows from that. It works on the matters that a trader thinks
 * about and names none of them, so another job could learn in the same way.
 */

/** What made them expect too much, the largest part. Null if it was worth a try. */
export function findMistake({ expected, signals, read = signals, trap, tempted }: TradeThought): string | null {
  if (expected > DESK_HURDLE) return null
  const parts = Object.entries(signals).map(([id, move]): [string, number] => [id, (read[id] ?? 0) - move])
  if (trap !== null) parts.push([trap, tempted])
  const [worst] = parts
    .filter(([id, tooMuch]) => tooMuch >= SMALLEST_MISTAKE && Object.hasOwn(MISTAKES, id))
    .sort(([, a], [, b]) => b - a)
  return worst?.[0] ?? null
}

/** After a trade is closed: whether they see what they did wrong. */
export function reviewTrade(
  state: GameState,
  { traderId, assetId, openedTick, thought }: DeskPosition,
  /** After costs, as the trader feels it. */
  profit: number,
  /** Up to 99. */
  selfKnowledge: number,
): { state: GameState; mistake: Mistake | null } {
  const nothing = { state, mistake: null }
  if (!isFeatureOn('mistakes') || !thought) return nothing
  // A rule may have sold only a part of it, and it is not over yet.
  const isOpen = state.desk.positions.some(
    (p) => p.traderId === traderId && p.assetId === assetId && p.openedTick === openedTick,
  )
  const matter = isOpen ? null : findMistake(thought)
  if (matter === null) return nothing
  // It follows from the trade, so it never changes the luck of anything else.
  const luck = nextUniform(hashText(`mistake:${traderId}:${assetId}:${openedTick}`)).value
  // Few people question what made them money, so it takes twice the honesty.
  const chance = readCurve(MISTAKE_INSIGHT, selfKnowledge) ** (profit < 0 ? 1 : 2)
  if (luck >= chance) return { state, mistake: { matter, isLearned: false } }
  const mine = state.mistakes[traderId]
  return {
    state: { ...state, mistakes: { ...state.mistakes, [traderId]: { ...mine, [matter]: (mine?.[matter] ?? 0) + 1 } } },
    mistake: { matter, isLearned: true },
  }
}

/** From 0 to 1. The first times teach the most, and there is always a little more to learn. */
function getLearned(state: GameState, personId: string, matter: string): number {
  const times = isFeatureOn('mistakes') ? (state.mistakes[personId]?.[matter] ?? 0) : 0
  return times / (times + MISTAKE_HALF)
}

/** Their skill for one kind of clue. Mistakes close a part of the gap to the top, so a master gains little. */
export const getTaughtSkill = (state: GameState, personId: string, matter: string, skill: number): number =>
  skill + Math.max(0, MAX_SKILL - skill) * MISTAKE_SKILL * getLearned(state, personId, matter)

/** What is left of a trap for someone who fell into it before. */
export const getTrapLeft = (state: GameState, personId: string, trap: string): number =>
  1 - MISTAKE_TRAP * getLearned(state, personId, trap)

export interface LearnedView {
  id: string
  name: string
  lesson: string
  times: number
  /** From 0 to 1: how much of all that mistakes can teach about it. */
  share: number
}

/** What somebody has learned from mistakes, the most first. */
export const getLearnedView = (state: GameState, personId: string): LearnedView[] =>
  Object.entries(isFeatureOn('mistakes') ? (state.mistakes[personId] ?? {}) : {})
    .flatMap(([id, times]): LearnedView[] => {
      const known = Object.hasOwn(MISTAKES, id) ? MISTAKES[id] : undefined
      return known ? [{ id, ...known, times, share: getLearned(state, personId, id) }] : []
    })
    .sort((a, b) => b.times - a.times)

/** For people who leave. */
export function forgetMistakes(state: GameState, personId: string): GameState {
  const { [personId]: _gone, ...mistakes } = state.mistakes
  return { ...state, mistakes }
}
