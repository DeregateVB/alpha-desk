import {
  ADVICE_BOND,
  ADVICE_BOND_DAYS,
  ADVICE_FRESH,
  ADVICE_HALF,
  ADVICE_PEAK,
  ADVICE_REVIEW_DAYS,
  ADVICE_XP,
  DIG_FLOOR,
  USUAL_DIGGING,
} from '../data/config'
import { ADVICE_ATTENTION } from '../data/skillCurves'
import type { AccountId, AttentionState, GameState, StaffMember } from '../types/game'
import { getHelpDesk } from './accounts'
import { readCurve } from './curve'
import type { Parts } from './helping'
import { getPersonModifiers } from './person'
import { rememberWhile } from './remember'
import { getEffectiveness, isWorking } from './staffMember'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'

/**
 * What analysts do with their time. They have a few parts of attention, more with their
 * level, and give each part to a trader or to work of their own (`adviceStage.ts` decides):
 *
 *   traders   judge better what both cover, and learn a little faster. The first part does
 *             the most. The more two have worked together, the more it brings
 *   digging   more news before everyone else, and unknown companies more often
 *
 * With the feature off, an analyst helps every trader fully, as in earlier versions.
 */

/** Stands among the parts for the time that an analyst keeps for work of their own. */
export const DIGGING = 'digging'

export const createAttention = (seed: number): AttentionState => ({
  // Mixed, so that analysts never change the luck of the market.
  rngState: (seed ^ 0x71d3a92f) >>> 0,
  people: {},
})

/** Into how many parts they divide their time. */
export const getAdviceAttention = ({ level }: Pick<StaffMember, 'level'>): number => Math.round(readCurve(ADVICE_ATTENTION, level))

/** How long until they think again about whom they help. */
export const getAdviceReviewDays = (analyst: StaffMember): number =>
  Math.max(1, Math.round(ADVICE_REVIEW_DAYS / getPersonModifiers(analyst).reviewMult))

const countTraders = (state: GameState, accountId: string): number => countAllTraders(state.staff).get(accountId) ?? 0

/** By the account whose analysts help them. */
const countAllTraders = rememberWhile((staff: readonly StaffMember[]) => {
  const counts = new Map<string, number>()
  for (const { accountId } of staff.filter((member) => canDo(member, 'trade'))) {
    const desk = getHelpDesk(accountId)
    counts.set(desk, (counts.get(desk) ?? 0) + 1)
  }
  return counts
})

/** Parts of the attention that somebody gets. A new analyst helps everyone alike until they have looked around. */
function getUnits(state: GameState, analyst: StaffMember, id: string): number {
  const plan = Object.hasOwn(state.attention.people, analyst.id) ? state.attention.people[analyst.id] : undefined
  if (plan) return plan.parts[id]?.units ?? 0
  const own = getAdviceAttention(analyst) * USUAL_DIGGING
  if (id === DIGGING) return own
  return (getAdviceAttention(analyst) - own) / Math.max(1, countTraders(state, analyst.accountId))
}

/** What so many parts of the attention are worth. 1 for two parts, which is what a single trader gets from a beginner. */
export const getPartsWorth = (units: number): number => (ADVICE_PEAK * units) / (units + ADVICE_HALF)

/** 0 for two who have just met, 1 for two who have worked together for a long time. */
export const getBond = (state: GameState, analystId: string, traderId: string): number =>
  Math.min(1, (state.attention.people[analystId]?.together[traderId] ?? 0) / ADVICE_BOND_DAYS)

/** What the help of an analyst to one trader is multiplied by, apart from how much of it there is. */
export function getAdviceQuality(state: GameState, analyst: StaffMember, traderId: string): number {
  if (!isFeatureOn('analystTime')) return 1
  const { bondMult, reviewMult } = getPersonModifiers(analyst)
  return (1 + ADVICE_BOND * bondMult * getBond(state, analyst.id, traderId)) * reviewMult ** ADVICE_FRESH
}

/** What the help of an analyst to one trader is multiplied by. */
export function getAdviceFactor(state: GameState, analyst: StaffMember, traderId: string): number {
  if (!isFeatureOn('analystTime')) return 1
  return getPartsWorth(getUnits(state, analyst, traderId)) * getAdviceQuality(state, analyst, traderId)
}

/** What more time for their own work does to news and hidden gems. 1 is what an analyst usually does. */
export function getDigging(state: GameState, analyst: StaffMember): number {
  if (!isFeatureOn('analystTime')) return 1
  const share = getUnits(state, analyst, DIGGING) / getAdviceAttention(analyst)
  return getDiggingAt(analyst, share)
}

export const getDiggingAt = (analyst: StaffMember, share: number): number =>
  (DIG_FLOOR + ((1 - DIG_FLOOR) * share) / USUAL_DIGGING) * getPersonModifiers(analyst).digMult

/** How much faster a trader learns with so many parts of it. */
export const getAdviceLesson = (analyst: StaffMember, units: number): number =>
  ADVICE_XP * getEffectiveness(analyst) * getPersonModifiers(analyst).coachingMult * (units / (units + 1))

/** What the XP of a trader is multiplied by. Only the best teacher counts. */
export function getAdviceLessons(state: GameState, trader: StaffMember): number {
  if (!isFeatureOn('analystTime') || !canDo(trader, 'trade')) return 1
  return 1 + Math.max(0, ...getAdvisers(state, trader).map((analyst) => getAdviceLesson(analyst, getUnits(state, analyst, trader.id))))
}

/** Analysts at work who can help a trader. */
export const getAdvisers = (state: GameState, { accountId }: Pick<StaffMember, 'accountId'>): readonly StaffMember[] =>
  getAllAdvisers(state.staff).get(getHelpDesk(accountId)) ?? []

/** Traders whom the analysts of an account can help, also those with a client. */
export const getAdvisedTraders = (state: Pick<GameState, 'staff'>, accountId: AccountId): StaffMember[] =>
  state.staff.filter((member) => canDo(member, 'trade') && getHelpDesk(member.accountId) === accountId)

/** By their account. Every trader asks in every tick. */
const getAllAdvisers = rememberWhile((staff: readonly StaffMember[]) => {
  const byAccount = new Map<string, StaffMember[]>()
  for (const member of staff) {
    if (!canDo(member, 'advise') || !isWorking(member)) continue
    const others = byAccount.get(member.accountId)
    if (others) others.push(member)
    else byAccount.set(member.accountId, [member])
  }
  return byAccount
})

export const getParts = (state: GameState, analyst: StaffMember): Parts => state.attention.people[analyst.id]?.parts ?? {}

/** The most that so many parts bring if each goes where it does most. `worths` is what help at full strength brings with each person. */
export function getBestSplit(worths: readonly number[], parts: number): number {
  const units = worths.map(() => 0)
  let total = 0
  for (let i = 0; i < parts; i++) {
    let [best, most] = [-1, 0]
    worths.forEach((worth, at) => {
      const more = worth * (getPartsWorth((units[at] ?? 0) + 1) - getPartsWorth(units[at] ?? 0))
      if (more > most) [best, most] = [at, more]
    })
    if (best < 0) break
    units[best] = (units[best] ?? 0) + 1
    total += most
  }
  return total
}
