import { FOUNDER_TALENT } from '../data/config'
import { GOODS_BY_ID } from '../data/goods'
import type { CompanyId, CompanyProfile, CompanyState, GameState } from '../types/game'
import { createCompany } from './company'
import { findCompanyName } from './founding'
import { createManagement } from './management'
import { getEntryLevel } from './research'
import { forkRng, nextUniform } from './rng'

/**
 * A company that the player's own one builds instead of buying it, such as a mine or a
 * logistics firm. It starts with someone usual at the top, and has its own random
 * numbers. `cost` is what it took to build it. The caller sets the owner.
 */
export function createSubsidiary(
  state: GameState,
  id: CompanyId,
  fallbackName: string,
  profile: CompanyProfile,
  cost: number,
): CompanyState {
  const { productId, revenueAnnual, netMargin } = profile
  const { own } = forkRng((state.rngState ^ state.tick) >>> 0)
  const rolls = [nextUniform(own)]
  while (rolls.length < 3) rolls.push(nextUniform(rolls.at(-1)?.rngState ?? own))
  const sector = GOODS_BY_ID.get(productId)?.sector ?? 'other'
  const name = findCompanyName(state, sector, rolls.map(({ value }) => value)) ?? fallbackName
  const plain = createCompany(name, profile)
  const level = getEntryLevel(state.goods, productId, FOUNDER_TALENT)
  const management = createManagement(id, null, state.tick, rolls.at(-1)?.rngState ?? own)
  return {
    ...plain,
    lines: plain.lines.map((line) => ({ ...line, quality: level, technology: level })),
    // As `runManagement` keeps it from the next day on.
    leader: { skill: management.ceo.skill, boldness: 0.5 },
    management: {
      ...management,
      // Or building one just to sell it would be free money.
      paidMultiple: cost / (revenueAnnual * netMargin),
    },
  }
}
