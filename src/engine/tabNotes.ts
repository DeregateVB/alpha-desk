import type { Destination, TabId } from '../data/tabs'
import type { GameState } from '../types/game'
import { canServe } from './clients'
import { countWaiting } from './regulars'
import { getMainCompany } from './factory'
import { getKeyPeople } from './keyPeople'
import { canLearn } from './skillTree'
import { getSubsidiaries } from './subsidiaries'
import { isFeatureOn } from './switches'
import { isTrialOver } from './trial'

/**
 * The small number next to the name of a tab or subtab: what waits there for the player. A tab
 * adds up its subtabs. Something else that waits is one more entry.
 */
const NOTES: readonly {
  place: Destination
  count: (state: GameState) => number
  /** What waits, for one and for several. */
  words: readonly [string, string]
}[] = [
  {
    place: { tab: 'market', page: 'gems' },
    count: ({ scouting }) => (isFeatureOn('hiddenGems') ? scouting.finds.length : 0),
    words: ['small company was found', 'small companies were found'],
  },
  {
    place: { tab: 'firm', page: 'clients' },
    count: ({ clients, staff }) =>
      isFeatureOn('clients') && staff.some(canServe) ? countWaiting({ clients, staff }) : 0,
    words: ['client waits for an answer', 'clients wait for an answer'],
  },
  {
    place: { tab: 'staff', page: 'team' },
    count: ({ staff }) => staff.filter(canLearn).length,
    words: ['person has skill points to spend', 'people have skill points to spend'],
  },
  {
    place: { tab: 'staff', page: 'hire' },
    count: (state) => (isTrialOver(state) ? 1 : 0),
    words: ['person on trial waits for an answer', 'people on trial wait for an answer'],
  },
  {
    place: { tab: 'team', page: 'people' },
    count: (state) => {
      const factory = getMainCompany(state)?.factory
      return factory ? getKeyPeople(factory).filter(canLearn).length : 0
    },
    words: ['person has skill points to spend', 'people have skill points to spend'],
  },
  {
    place: { tab: 'subsidiaries', page: 'own' },
    count: (state) =>
      getSubsidiaries(state).filter(({ company }) => company.management && canLearn(company.management.ceo)).length,
    words: ['CEO has skill points to spend', 'CEOs have skill points to spend'],
  },
]

export interface Waiting {
  waiting: number
  note: string
}

/** What waits in a tab, or only in one of its subtabs. */
export function getWaiting(state: GameState, tabId: TabId, pageId?: string): Waiting {
  const parts = NOTES.filter(({ place }) => place.tab === tabId && (pageId === undefined || place.page === pageId))
    .map(({ count, words: [one, several] }) => {
      const waiting = count(state)
      return { waiting, note: `${waiting} ${waiting === 1 ? one : several}` }
    })
    .filter(({ waiting }) => waiting > 0)
  return {
    waiting: parts.reduce((sum, { waiting }) => sum + waiting, 0),
    note: parts.map(({ note }) => note).join(', '),
  }
}
