import {
  BIG_LOSS,
  BIG_WIN,
  MAX_STAFF_LEVEL,
  TICKS_PER_DAY,
  USUAL_CLEANLINESS,
} from '../data/config'
import { ITEMS_BY_ID, PERSONAL_ITEMS } from '../data/items'
import { REGIMES_BY_ID } from '../data/regimes'
import type { FeatId, GameState, PersonalItem, StaffMember, StaffRole } from '../types/game'
import { getFeatXp, getItemSlots, getXpFeats } from './experience'
import { isWorking } from './staffMember'

/**
 * Personal items. The steps are kept apart so that each can change alone:
 *
 *   FEATS             what happened to a person, counted once per market day
 *   PERSONAL_ITEMS    which feat brings which item, and what the item does
 *   putToUse, putAway which items count now
 *
 * An item in use is a perk, so the pipeline of the person needs no code for it.
 */

interface Feat {
  /** What to do, for the player. */
  label: string
  /** The new count after a day, from the old one. */
  count: (state: GameState, member: StaffMember, before: number) => number
}

/** Things of the last market day. */
const isToday = (state: GameState, tick: number): boolean => tick > state.tick - TICKS_PER_DAY

/** Return of each trade that a trader closed today. */
const getReturnsToday = (state: GameState, member: StaffMember): number[] =>
  state.desk.trades.flatMap(({ tick, traderId, profit, total }) =>
    traderId === member.id && profit !== null && total > profit && isToday(state, tick)
      ? profit / (total - profit)
      : [],
  )

/** A new feat is one entry here and in `FeatId`. */
export const FEATS: Readonly<Record<FeatId, Feat>> = {
  downturnDays: {
    label: 'Seconds at work in a falling market',
    count: (state, member, before) =>
      before +
      (isWorking(member) && REGIMES_BY_ID.get(state.macro.regimeId)?.tone === 'down' ? 1 : 0),
  },
  burnouts: {
    label: 'Burned out',
    count: (state, member, before) =>
      before +
      state.journal.filter(
        ({ kind, subjectId, tick }) =>
          kind === 'burnedOut' && subjectId === member.id && isToday(state, tick),
      ).length,
  },
  level: { label: 'Level reached', count: (_, member) => member.level },
  profit: {
    label: 'Dollars made in closed trades',
    // The most they ever had, so that a loss takes nothing back.
    count: (_, { record }, before) =>
      Math.max(before, Math.floor(record.grossAlpha - record.tradingCosts)),
  },
  closedTrades: { label: 'Trades closed', count: (_, member) => member.record.closedTrades },
  bigWins: {
    label: `Trades closed with at least ${BIG_WIN * 100}% gain`,
    count: (state, member, before) =>
      before + getReturnsToday(state, member).filter((share) => share >= BIG_WIN).length,
  },
  bigLosses: {
    label: `Trades closed with at least ${BIG_LOSS * 100}% loss`,
    count: (state, member, before) =>
      before + getReturnsToday(state, member).filter((share) => share <= -BIG_LOSS).length,
  },
  rightStories: {
    label: 'Stories heard early that came true',
    count: (state, member) => state.tips.records[member.id]?.right ?? 0,
  },
  rightStops: {
    label: 'Stops after which the price fell',
    count: (_, member) => member.record.goodTrades,
  },
  moments: {
    label: 'Special moments',
    // Counted when they happen, by `rollMoment`.
    count: (_state, _member, before) => before,
  },
  cleanDays: {
    label: 'Seconds at work in a clean office',
    count: (state, member, before) =>
      before +
      (isWorking(member) && state.office.housekeeping.cleanliness >= USUAL_CLEANLINESS ? 1 : 0),
  },
}

export const FEAT_IDS = Object.keys(FEATS) as FeatId[]

export const getPossibleItems = (role: StaffRole): readonly PersonalItem[] =>
  PERSONAL_ITEMS.filter(({ roles }) => !roles || roles.includes(role))

export const isInUse = (member: StaffMember, itemId: string): boolean =>
  member.items.includes(itemId) && member.perks.includes(itemId)

export const getItemsInUse = (member: StaffMember): string[] =>
  member.items.filter((id) => isInUse(member, id))

export const hasFreeItemSlot = (member: StaffMember): boolean =>
  getItemsInUse(member).length < getItemSlots(member.role, member.level)

export const putToUse = (member: StaffMember, itemId: string): StaffMember => ({
  ...member,
  perks: [...member.perks, itemId],
})

export const putAway = (member: StaffMember, itemId: string): StaffMember => ({
  ...member,
  perks: member.perks.filter((id) => id !== itemId),
})

/** Counts the day for everyone and hands out what they have earned, once per market day. */
export function awardItems(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0 || state.staff.length === 0) return state
  return { ...state, staff: state.staff.map((member) => awardTo(state, member)) }
}

/** A new item is put to use at once if there is room. The player can put it away. */
function awardTo(state: GameState, member: StaffMember): StaffMember {
  const possible = getPossibleItems(member.role)
  const feats: StaffMember['feats'] = { ...member.feats }
  for (const id of new Set([...possible.map(({ feat }) => feat), ...getXpFeats(member.role)])) {
    feats[id] = FEATS[id].count(state, member, feats[id] ?? 0)
  }
  // At the top level there is nothing left to learn.
  const lesson = member.level < MAX_STAFF_LEVEL ? getFeatXp(member.role, member.feats, feats) : 0
  const xp = member.xp + lesson
  let next: StaffMember = { ...member, feats, xp }
  for (const { id, feat, goal } of possible) {
    if (next.items.includes(id) || (feats[feat] ?? 0) < goal) continue
    next = { ...next, items: [...next.items, id] }
    if (hasFreeItemSlot(next)) next = putToUse(next, id)
  }
  return next
}

/** For saves: drops unknown items, and those in use without being owned or without room. */
export function cleanItems(
  raw: unknown,
  perks: readonly string[],
  role: StaffRole,
  level: number,
): Pick<StaffMember, 'items' | 'perks'> {
  const saved: ReadonlySet<unknown> = new Set(Array.isArray(raw) ? raw : [])
  const possible = getPossibleItems(role).map(({ id }) => id)
  // In the order in which the person earned them.
  const items = [...saved].filter((id): id is string => possible.some((known) => known === id))
  const used = perks.filter((id) => items.includes(id)).slice(0, getItemSlots(role, level))
  return { items, perks: perks.filter((id) => !ITEMS_BY_ID.has(id) || used.includes(id)) }
}
