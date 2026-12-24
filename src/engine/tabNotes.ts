import type { TabId } from '../data/tabs'
import type { GameState } from '../types/game'
import { getKeyPeople } from './keyPeople'
import { getMainCompany } from './factory'
import { canLearn } from './skillTree'
import { getSubsidiaries } from './subsidiaries'

/**
 * The small number next to the name of a tab: how many people there have skill points that wait
 * for the player. Another tab is one more entry.
 */
const WAITING: Partial<Record<TabId, (state: GameState) => number>> = {
  staff: ({ staff }) => staff.filter(canLearn).length,
  team: (state) => {
    const factory = getMainCompany(state)?.factory
    return factory ? getKeyPeople(factory).filter(canLearn).length : 0
  },
  subsidiaries: (state) =>
    getSubsidiaries(state).filter(({ company }) => company.management && canLearn(company.management.ceo)).length,
}

export const countLearners = (tabId: TabId, state: GameState): number => WAITING[tabId]?.(state) ?? 0
