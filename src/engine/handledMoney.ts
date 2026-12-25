import { STRETCH_MOST } from '../data/config'
import { BOOK_BY_LEVEL, BOOK_BY_SKILL, OTHERS_BOOK_BY_LEVEL } from '../data/skillCurves'
import { ARCHETYPES_BY_ID } from '../data/staff'
import type { AccountId, StaffMember } from '../types/game'
import { isClientAccount, isMoneyOfOthers } from './accounts'
import { readCurve } from './decision'
import { getPersonModifiers } from './person'

/** How much more than for the firm somebody handles for investors and clients. It takes experience. */
export const getBookMult = (accountId: AccountId, level: number): number =>
  isMoneyOfOthers(accountId) ? readCurve(OTHERS_BOOK_BY_LEVEL, level) : 1

/**
 * The most they ever invest: what they handle well, or a few times that if they may take too much.
 * A client's money needs no such end, because clients bring about what the best trader handles.
 */
export function getMostMoney({ mandate, accountId }: Pick<StaffMember, 'mandate' | 'accountId'>, handles: number): number {
  if (!mandate.stretch) return handles
  return isClientAccount(accountId) ? Infinity : handles * STRETCH_MOST
}

/** What somebody with this job, level and skill handles well, for one account. */
export function getHandledMoney(trader: StaffMember, accountId: AccountId = trader.accountId): number {
  const skills = Object.values(trader.skills)
  const average = skills.reduce((sum, skill) => sum + skill, 0) / Math.max(1, skills.length)
  return (
    (ARCHETYPES_BY_ID.get(trader.archetypeId)?.bookLimit ?? 0) *
    readCurve(BOOK_BY_SKILL, average) *
    readCurve(BOOK_BY_LEVEL, trader.level) *
    getPersonModifiers(trader).bookLimitMult *
    (trader.room?.book ?? 1) *
    getBookMult(accountId, trader.level)
  )
}
