import { DESK_LEADER_REVIEW_DAYS, LEADER_BOOK, LEADER_FRESH, LEADER_MONEY, LEADER_XP } from '../data/config'
import { LEADER_ATTENTION } from '../data/skillCurves'
import type { AccountId, Backing, BackingState, GameState, StaffMember } from '../types/game'
import { getAccount } from './accounts'
import { readCurve } from './curve'
import { getHandledMoney, getMostMoney } from './handledMoney'
import { getModifiers } from './modifiers'
import { getPersonModifiers } from './person'
import { getPositions } from './positions'
import { getProgramEffects } from './programs'
import { getInvestable } from './reserve'
import { findPostHolder, getEffectiveness } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * What the attention of a desk leader does. The leader has a few parts of it, more with
 * their level, and gives each part to a trader (`backingStage.ts` decides to whom):
 *
 *   money    whoever has more weight gets more of the money that the traders share
 *   book     they handle more money well, so a leader also helps a firm that has plenty
 *   lessons  they learn faster. The first part does the most, so sharing teaches more
 *
 * The first two grow with every part, so backing a few earns more now.
 */

export const createBacking = (seed: number): BackingState => ({
  // Mixed, so that the leader never changes the luck of the market.
  rngState: (seed ^ 0x2c9277b5) >>> 0,
  desks: {},
})

/** Who leads the traders of an account now. */
export const getDeskLeader = (state: GameState, accountId: AccountId): StaffMember | undefined =>
  isFeatureOn('deskLeaders') ? findPostHolder(state, 'backTraders', [accountId]) : undefined

/** Into how many parts they divide their attention. */
export const getAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(LEADER_ATTENTION, level))

/** How long until they look at the desk again. */
export const getReviewDays = (leader: StaffMember): number =>
  Math.max(1, Math.round(DESK_LEADER_REVIEW_DAYS / getPersonModifiers(leader).reviewMult))

/** What more looks at the desk make of the same attention. */
const getFreshness = (leader: StaffMember): number => getPersonModifiers(leader).reviewMult ** LEADER_FRESH

/** What each part does for the money of a trader. */
export const getBackingStrength = (leader: StaffMember): number =>
  getEffectiveness(leader) * getPersonModifiers(leader).backingMult * getFreshness(leader)

/** How much faster somebody learns with so many parts of it. */
export const getCoaching = (leader: StaffMember, units: number): number =>
  1 + LEADER_XP * getEffectiveness(leader) * getPersonModifiers(leader).coachingMult * getFreshness(leader) * (units / (units + 1))

export const getBacking = (state: GameState, trader: StaffMember): Backing | undefined => {
  const traders = state.backing.desks[trader.accountId]?.traders
  return traders && Object.hasOwn(traders, trader.id) ? traders[trader.id] : undefined
}

const NOTHING = { weight: 1, book: 1 }

const getEffects = (strength: number, units: number) => ({
  weight: 1 + LEADER_MONEY * strength * units,
  book: 1 + LEADER_BOOK * strength * units,
})

/** What a trader has from their leader now. */
export function getBackingEffects(state: GameState, trader: StaffMember): { weight: number; book: number } {
  const units = getBacking(state, trader)?.units ?? 0
  const leader = units > 0 ? getDeskLeader(state, trader.accountId) : undefined
  return leader ? getEffects(getBackingStrength(leader), units) : NOTHING
}

/** What the XP of a trader is multiplied by. */
export function getCoachingOf(state: GameState, trader: StaffMember): number {
  const units = getBacking(state, trader)?.units ?? 0
  const leader = units > 0 ? getDeskLeader(state, trader.accountId) : undefined
  return leader && canDo(leader, 'coachTraders') ? getCoaching(leader, units) : 1
}

/** What somebody with more weight may invest, if the player lets them invest `share`. All or nothing stays as it is. */
export const weigh = (share: number, weight: number): number => (share * weight) / (1 - share + share * weight)

// The split ----------------------------------------------------------------------------

export const getDeskTraders = (state: GameState, accountId: AccountId): StaffMember[] =>
  state.staff.filter((member) => canDo(member, 'trade') && member.accountId === accountId)

/** The money that the traders of an account share: free cash and all their trades. */
export function getPool(state: GameState, accountId: AccountId, traders: readonly StaffMember[]): number {
  const account = getAccount(state, accountId)
  if (!account) return 0
  const invested = traders.reduce(
    (sum, trader) =>
      getPositions(state, trader).reduce((s, { assetId, shares }) => s + shares * (state.assets[assetId]?.price ?? 0), sum),
    0,
  )
  return getInvestable(state, account).cash + invested
}

/** How much more each trader handles because of everything but their leader. */
export function getOtherBooks(state: GameState): (trader: StaffMember) => number {
  const { bookLimitMult } = getModifiers(state)
  return (trader) => bookLimitMult * getProgramEffects(state, trader).book
}

/** Halves the search for the cash that is left this many times. */
const SPLIT_STEPS = 24

/**
 * How much each trader has invested once everybody has as much as they may. Everyone may
 * take a share of the free cash, so what one takes is missing for the others.
 */
export function splitMoney(
  pool: number,
  traders: readonly StaffMember[],
  getUnits: (traderId: string) => number,
  strength: number,
  /** How much more each of them handles, from `getOtherBooks`. */
  getBookMult: (trader: StaffMember) => number = () => 1,
): number[] {
  const wants = traders.map((trader) => {
    const { weight, book } = getEffects(strength, getUnits(trader.id))
    const share = Math.min(0.999, weigh(trader.mandate.budgetShare, weight))
    return {
      perCash: share / (1 - share),
      most: getMostMoney(trader, getHandledMoney(trader) * book * getBookMult(trader)),
    }
  })
  const take = (cash: number) => wants.map(({ perCash, most }) => Math.min(most, perCash * cash))
  let [low, high] = [0, Math.max(0, pool)]
  for (let i = 0; i < SPLIT_STEPS; i++) {
    const cash = (low + high) / 2
    if (cash + take(cash).reduce((sum, money) => sum + money, 0) > pool) high = cash
    else low = cash
  }
  return take(low)
}

/**
 * The part of a trader's money that they only have because of the leader. Below 0 for
 * whoever has less than without one, so that taking money away counts as well.
 */
export function getLeadersShare(state: GameState, trader: StaffMember): number {
  const leader = getDeskLeader(state, trader.accountId)
  if (!leader) return 0
  const traders = getDeskTraders(state, trader.accountId)
  const at = traders.findIndex(({ id }) => id === trader.id)
  const pool = getPool(state, trader.accountId, traders)
  const units = (id: string) => state.backing.desks[trader.accountId]?.traders[id]?.units ?? 0
  const others = getOtherBooks(state)
  const money = splitMoney(pool, traders, units, getBackingStrength(leader), others)[at] ?? 0
  const alone = splitMoney(pool, traders, () => 0, 0, others)[at] ?? 0
  return money > 0 ? Math.max(-MOST_TAKEN, 1 - alone / money) : 0
}

/** Nobody is charged for more than this many times the trade that did happen. */
const MOST_TAKEN = 2
