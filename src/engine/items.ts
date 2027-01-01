import {
  BIG_LOSS,
  BIG_WIN,
  CLEAN_PLANT,
  FULL_DELIVERY,
  MAX_STAFF_LEVEL,
  SMALL_WIN,
  TICKS_PER_DAY,
  USUAL_CLEANLINESS,
  WAITED_DAYS,
} from '../data/config'
import { ITEMS_BY_ID, PERSONAL_ITEMS } from '../data/items'
import { REGIMES_BY_ID } from '../data/regimes'
import { ROLES } from '../data/roles'
import type {
  FactorySite,
  FactoryState,
  FeatId,
  GameState,
  KeyPerson,
  Learner,
  PersonalItem,
  StaffMember,
} from '../types/game'
import { isDown } from './engineering'
import { getCompanyEffects } from './companyEffects'
import { getLessonShare, getFeatXp, getItemSlots, getXpFeats } from './experience'
import { getMainCompany } from './factory'
import { getHonourFeats, grantHonours } from './honours'
import { record } from './journal'
import { getKeyPeople, getSeats, setKeyPerson } from './keyPeople'
import { isWorking } from './staffMember'
import { onlyOn } from './switches'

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
  /** The new count after a day, from the old one. Missing for what only a factory has. */
  count?: (state: GameState, member: StaffMember, before: number) => number
  /** The same for someone who runs the player's factory. Missing for what only the office has. */
  countInFactory?: (work: FactoryWork, person: KeyPerson, before: number) => number
}

/** What a day in the factory was like. */
interface FactoryWork {
  factory: FactoryState
  /** The plant they work at. Null for those who serve the whole company. */
  site: FactorySite | null
  /** Share of the orders that could be filled. */
  delivery: number
}

/** Anyone who can earn items: the staff, and the people who run the factory. */
export type ItemOwner = Learner & Pick<KeyPerson, 'items' | 'feats'>

/** People at a plant without lines have done nothing yet. */
const isBusy = ({ factory, site }: FactoryWork): boolean => 
  (site ? [site] : factory.sites).some(({ lines }) => lines > 0)

/** Things of the last market day. */
const isToday = (state: GameState, tick: number): boolean => tick > state.tick - TICKS_PER_DAY

/** Return of each trade that a trader closed today. */
const getReturnsToday = (state: GameState, member: StaffMember): number[] =>
  // A call or put wins or loses most of its price every time, so it is no feat.
  state.desk.trades.flatMap(({ tick, traderId, profit, total, option }) =>
    traderId === member.id && !option && profit !== null && total > profit && isToday(state, tick)
      ? profit / (total - profit)
      : [],
  )

/** A new feat is one entry here and in `FeatId`. */
export const FEATS: Readonly<Record<FeatId, Feat>> = {
  deliveries: {
    label: 'Delivery contracts that made money',
    count: (state, member, before) =>
      before + (state.deliveries?.results ?? []).filter(({ traderId, gain, tick }) => traderId === member.id && gain > 0 && isToday(state, tick)).length,
  },
  ruleWins: {
    label: 'Good orders of the house rules they run',
    // The most at one time, because a rule that is dropped takes its results with it.
    count: ({ automation: { rules, results } }, member, before) => {
      const own = new Set(rules.filter(({ staffId }) => staffId === member.id).map(({ id }) => id))
      return Math.max(before, results.tries.reduce((sum, { ruleId, good }) => (own.has(ruleId) ? sum + good : sum), 0))
    },
  },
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
  level: {
    label: 'Level reached',
    count: (_, member) => member.level,
    countInFactory: (_, person) => person.level,
  },
  profit: {
    label: 'Dollars made in closed trades',
    // The most they ever had, so that a loss takes nothing back.
    count: (_, { record }, before) =>
      Math.max(before, Math.floor(record.grossAlpha - record.tradingCosts)),
  },
  closedTrades: { label: 'Trades closed', count: (_, member) => member.record.closedTrades },
  bigWins: {
    label: `Trades closed with at least ${Math.round(BIG_WIN * 100)}% gain`,
    count: (state, member, before) =>
      before + getReturnsToday(state, member).filter((share) => share >= BIG_WIN).length,
  },
  bigLosses: {
    label: `Trades closed with at least ${Math.round(BIG_LOSS * 100)}% loss`,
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
  backedWins: {
    label: 'Trades where their split paid off',
    count: (state, member) => state.staffReports.people[member.id]?.right ?? 0,
  },
  goodDeals: {
    label: 'Deals that made money',
    count: (state, member) => state.staffReports.people[member.id]?.right ?? 0,
  },
  goodHolds: {
    label: 'Orders held back that would have lost money',
    count: (state, member) => state.staffReports.people[member.id]?.right ?? 0,
  },
  closedOutages: {
    label: 'Machines that broke down and run again',
    count: (state, _member, before) => Math.max(before, state.engineering.outages - (isDown(state) ? 1 : 0)),
  },
  longWaits: {
    label: 'Bought after a long wait',
    count: ({ desk, tick }, { id }, before) => {
      const run = desk.runs[id]
      const hasBought = run !== undefined && run.waited >= WAITED_DAYS && desk.trades.some((trade) => trade.traderId === id && trade.actionType === 'buy' && trade.tick === run.tick)
      return before + (hasBought && run.tick > tick - TICKS_PER_DAY ? 1 : 0)
    },
  },
  bestStreak: {
    label: 'Most good trades in a row',
    count: ({ desk }, { id }, before) => Math.max(before, desk.runs[id]?.streak ?? 0),
  },
  downturnWins: {
    label: 'Good trades closed in a falling market',
    count: (state, member, before) =>
      before + (REGIMES_BY_ID.get(state.macro.regimeId)?.tone === 'down' ? getReturnsToday(state, member).filter((share) => share > 0).length : 0),
  },
  smallWins: {
    label: `Trades closed with a gain of up to ${Math.round(SMALL_WIN * 100)}%`,
    count: (state, member, before) => before + getReturnsToday(state, member).filter((share) => share > 0 && share <= SMALL_WIN).length,
  },
  paidClients: {
    label: 'Clients who paid',
    count: (state, member) => state.staffReports.people[member.id]?.right ?? 0,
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
  deliveryDays: {
    label: 'Seconds at work while every order was filled',
    countInFactory: (work, _person, before) =>
      before + (isBusy(work) && work.delivery >= FULL_DELIVERY ? 1 : 0),
  },
  cleanPlantDays: {
    label: 'Seconds at work in a clean plant',
    countInFactory: (work, _person, before) =>
      before + (isBusy(work) && work.factory.cleanliness >= CLEAN_PLANT ? 1 : 0),
  },
}

export const FEAT_IDS = Object.keys(FEATS) as FeatId[]

/** Entries without `roles` are for the whole office. */
export const getPossibleItems = (role: string): readonly PersonalItem[] =>
  PERSONAL_ITEMS.filter(({ roles }) => (roles ? roles.includes(role) : Object.hasOwn(ROLES, role)))

export const isInUse = ({ items, perks }: ItemOwner, itemId: string): boolean =>
  items.includes(itemId) && perks.includes(itemId)

export const getItemsInUse = (owner: ItemOwner): string[] =>
  owner.items.filter((id) => isInUse(owner, id))

export const hasFreeItemSlot = (owner: ItemOwner): boolean =>
  getItemsInUse(owner).length < getItemSlots(owner.role, owner.level)

export const putToUse = <T extends ItemOwner>(owner: T, itemId: string): T => ({
  ...owner,
  perks: [...owner.perks, itemId],
})

export const putAway = <T extends ItemOwner>(owner: T, itemId: string): T => ({
  ...owner,
  perks: owner.perks.filter((id) => id !== itemId),
})

// Every day ---------------------------------------------------------------------

/** Counts the day for everyone and hands out what they have earned, once per market day. */
export function awardItems(state: GameState): GameState {
  if (state.tick % TICKS_PER_DAY !== 0) return state
  const taken = getTakenUniques(state)
  return awardInFactory(awardStaff(state, taken), taken)
}

/** Unique items that somebody has. Whoever comes first in a day takes one. */
function getTakenUniques(state: GameState): Set<string> {
  const factory = getMainCompany(state)?.company.factory
  const owners: ItemOwner[] = [...state.staff, ...(factory ? getKeyPeople(factory) : [])]
  // Whoever changed the job still owns what they earned in the old one.
  const stored = state.staff.flatMap(({ otherJob }) => otherJob?.items ?? [])
  return new Set([...owners.flatMap(({ items }) => items), ...stored].filter((id) => ITEMS_BY_ID.get(id)?.isUnique))
}

function awardStaff(state: GameState, taken: Set<string>): GameState {
  if (state.staff.length === 0) return state
  const entries: Parameters<typeof record>[1][] = []
  const staff = state.staff.map((member) => {
    const feats = countFeats(member, [...getXpFeats(member.role), ...getHonourFeats(member.role)], ({ count }, before) =>
      count?.(state, member, before),
    )
    // At the top level there is nothing left to learn.
    const lesson = member.level < MAX_STAFF_LEVEL ? getFeatXp(member.role, member.feats, feats) * getLessonShare(member.level) : 0
    const { member: honoured, found } = grantHonours(state, giveItems({ ...member, feats, xp: member.xp + lesson }, taken))
    for (const { id, kind, name } of found) {
      entries.push({ kind: kind === 'book' ? 'bookFound' : 'titleEarned', subjectId: member.id, label: `${member.name}: ${name}`, targetId: id })
    }
    return honoured
  })
  return entries.reduce(record, { ...state, staff })
}

/** For the player's company. Subsidiaries choose their own people, and nobody sees them. */
function awardInFactory(state: GameState, taken: Set<string>): GameState {
  const main = getMainCompany(state)
  const { factory } = main?.company ?? {}
  if (!main || !factory) return state
  const delivery = getCompanyEffects(main.company).capacity
  const awarded = getSeats(factory).reduce((next, { slot, siteId, person }) => {
    if (getPossibleItems(person.role).length === 0) return next
    const site = factory.sites.find(({ id }) => id === siteId) ?? null
    const feats = countFeats(person, [], ({ countInFactory }, before) =>
      countInFactory?.({ factory, site, delivery }, person, before),
    )
    return setKeyPerson(next, slot, siteId ?? undefined, giveItems({ ...person, feats }, taken))
  }, factory)
  return {
    ...state,
    companies: { ...state.companies, [main.id]: { ...main.company, factory: awarded } },
  }
}

/** Counts only what brings this person something. */
function countFeats(
  { role, feats: before }: ItemOwner,
  others: readonly FeatId[],
  count: (feat: Feat, before: number) => number | undefined,
): Partial<Record<FeatId, number>> {
  const feats = { ...before }
  for (const id of new Set([...getPossibleItems(role).map(({ feat }) => feat), ...others])) {
    const old = feats[id] ?? 0
    feats[id] = count(FEATS[id], old) ?? old
  }
  return feats
}

/** A new item is put to use at once if there is room. The player can put it away. */
function giveItems<T extends ItemOwner>(owner: T, taken: Set<string>): T {
  let next = owner
  for (const { id, feat, goal, isUnique } of onlyOn('perk', getPossibleItems(owner.role))) {
    if (next.items.includes(id) || (next.feats[feat] ?? 0) < goal) continue
    if (isUnique && taken.has(id)) continue
    if (isUnique) taken.add(id)
    next = { ...next, items: [...next.items, id] }
    if (hasFreeItemSlot(next)) next = putToUse(next, id)
  }
  return next
}

/** For saves: drops unknown items, and those in use without being owned or without room. */
export function cleanItems(
  raw: unknown,
  perks: readonly string[],
  role: string,
  level: number,
): { items: string[]; perks: string[] } {
  const saved: ReadonlySet<unknown> = new Set(Array.isArray(raw) ? raw : [])
  const possible = getPossibleItems(role).map(({ id }) => id)
  // In the order in which the person earned them.
  const items = [...saved].filter((id): id is string => possible.some((known) => known === id))
  const used = perks.filter((id) => items.includes(id)).slice(0, getItemSlots(role, level))
  return { items, perks: perks.filter((id) => !ITEMS_BY_ID.has(id) || used.includes(id)) }
}
