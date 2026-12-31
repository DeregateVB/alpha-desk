import { EXTRA_THOUGHTS_PER_DAY, MOST_THOUGHTS, THOUGHTS_AT_ONCE } from '../../data/config'
import type { DeskLook, GameState, StaffMember } from '../../types/game'

/**
 * The hook for traders who study several things at once. It is off as long as
 * `THOUGHTS_AT_ONCE` is 1. Each further thought is a second `DeskLook`, and the desk decides
 * about it with the same code as about the first, so money, rules and the risk officer hold for
 * all of them. Big news and investors who leave stay with the first one.
 */

/** Things that somebody studies beside the first one. The place for a perk or a trait that allows more. */
export const getSideThoughts = (asked: number = THOUGHTS_AT_ONCE): number =>
  Math.max(0, Math.min(MOST_THOUGHTS, Math.floor(asked)) - 1)

const isSame = (a: DeskLook, b: DeskLook): boolean =>
  a.subject !== null && b.subject !== null && a.subject.assetId === b.subject.assetId && a.subject.action === b.subject.action

function setLooks(state: GameState, traderId: string, main: DeskLook | undefined, side: readonly DeskLook[]): GameState {
  const { [traderId]: _main, ...looks } = state.desk.looks
  const { [traderId]: _side, ...others } = state.desk.sideLooks ?? {}
  return {
    ...state,
    desk: {
      ...state.desk,
      looks: main ? { ...looks, [traderId]: main } : looks,
      sideLooks: side.length > 0 ? { ...others, [traderId]: side } : others,
    },
  }
}

/** How many extra decisions the firm can still make today. */
export interface Spare {
  left: number
}

/** `think` is one turn of the desk for whatever this trader studies now. */
export function runSideLooks(state: GameState, trader: StaffMember, spare: Spare, think: (state: GameState) => GameState): GameState {
  const first = state.desk.looks[trader.id]
  const before = state.desk.sideLooks?.[trader.id] ?? []
  // The first thing may have become what they studied beside it.
  const kept = first ? before.filter((look) => !isSame(look, first)) : before
  let next = kept.length < before.length ? setLooks(state, trader.id, first, kept) : state
  for (let i = 0; i < getSideThoughts(); i++) {
    const main = next.desk.looks[trader.id]
    // Whoever has nothing in mind yet does not need a second thing.
    if (!main?.subject) return next
    const side = next.desk.sideLooks?.[trader.id] ?? []
    const look = side[i]
    if (look && next.tick < look.untilTick) continue
    if (spare.left <= 0) return next
    spare.left--
    const others = side.filter((_, index) => index !== i)
    const after = think(setLooks(next, trader.id, look, others))
    const found = after.desk.looks[trader.id]
    const isNew = found?.subject && ![main, ...others].some((other) => isSame(other, found))
    next = setLooks(after, trader.id, main, isNew ? [...others.slice(0, i), found, ...others.slice(i)] : others)
  }
  return next
}

export const createSpare = (): Spare => ({ left: EXTRA_THOUGHTS_PER_DAY })
