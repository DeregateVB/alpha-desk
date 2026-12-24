import { findOption } from '../data/eventChoices'
import type { ChoiceEffects, CompanyState, GameState } from '../types/game'
import type { CompanyEffects } from './companyEffects'
import { isFeatureOn } from './switches'

/**
 * What a decision of the player does while its event lasts. Each part of the game asks here
 * for its own part and never knows which option it was. Who gets asked, and what happens at
 * once, is in `eventChoiceStage.ts`.
 */

const NONE: ChoiceEffects = {}

/** For the trading firm. Nothing in AFK mode, because the event stands still there. */
export function getFirmChoice({ eventChoices, afk, tick }: GameState): ChoiceEffects {
  const { firm } = eventChoices.open
  if (!firm || afk.run || tick >= firm.endTick || !isFeatureOn('eventChoices')) return NONE
  return findOption(firm.choiceId, firm.optionId)?.effects ?? NONE
}

/** For the player's company, which carries a copy because its results know no other state. */
const getCompanyChoice = ({ eventAnswer }: CompanyState): ChoiceEffects =>
  eventAnswer && isFeatureOn('eventChoices')
    ? (findOption(eventAnswer.choiceId, eventAnswer.optionId)?.effects ?? NONE)
    : NONE

export function getChoiceEffects(company: CompanyState): Partial<CompanyEffects> {
  const { priceShare = 0 } = getCompanyChoice(company)
  return { premium: priceShare * Math.max(0, company.netMargin) }
}

/** The company as it is without the decision. */
export const withoutAnswer = (company: CompanyState): CompanyState => {
  if (!company.eventAnswer) return company
  const { eventAnswer: _over, ...rest } = company
  return rest
}
