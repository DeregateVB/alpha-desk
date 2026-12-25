import { TABS, WORLDS, type Destination, type PageDefinition, type PageId, type RevealId, type TabDefinition, type TabId, type WorldId } from '../data/tabs'
import { OFFICE_TIERS } from '../data/offices'
import type { GameState } from '../types/game'
import { hasClients } from './clients'
import { getDepotAccounts } from './depot'
import { getMainCompany } from './factory'
import { getFloorPlan } from './rooms'
import { canScout } from './scouting'
import { canDo } from './staffTasks'
import { isFeatureOn } from './switches'
import { isPlaceOpen } from './teams'
import { TEAM_PLACES } from '../data/teams'
import type { FeatureId } from '../data/features'

/** Which worlds and tabs there are now, and which tab belongs where. */

const isShown = (entry: { id: string; feature?: FeatureId }): boolean => !entry.feature || isFeatureOn(entry.feature)

/**
 * When something appears. It should not go away again while the player has some of it, so each
 * also asks for what is left behind.
 */
const REVEALS: Readonly<Record<RevealId, (state: GameState) => boolean>> = {
  factory: (state) => getMainCompany(state) !== null,
  // Stays while the depot is empty between two trades.
  firstShares: (state) => Object.keys(state.depot).length > 0 || getDepotAccounts(state).some(({ holdings }) => Object.keys(holdings).length > 0),
  firstTrade: ({ staff, automation }) =>
    automation.rules.length > 0 || staff.some(({ record }) => record.closedTrades > 0),
  scout: ({ staff, scouting, stakes }) => staff.some(canScout) || scouting.finds.length + stakes.length > 0,
  clients: hasClients,
  deals: ({ staff, deals }) => isFeatureOn('dealmakers') && (deals.held.length + deals.done > 0 || staff.some((person) => canDo(person, 'makeDeals'))),
  firstOffice: (state) => state.fund !== null || state.office.tierId !== OFFICE_TIERS[0].id,
  rooms: (state) => getFloorPlan(state) !== null,
  teams: (state) => state.teams.list.length > 0 || TEAM_PLACES.some((place) => isPlaceOpen(state, place)),
  firstTeam: ({ teams }) => teams.list.length > 0,
  rivals: ({ rivals }) => rivals.list.some(({ firm, history }) => firm.staff.length + history.length > 0) || rivals.nextOpeningTick > 0,
  seating: ({ staff, office }) => office.seats.length > 0 || staff.some((person) => canDo(person, 'seatPeople')),
}

const isNeeded = (state: GameState, { from }: Pick<TabDefinition, 'id' | 'from'>): boolean => !from || REVEALS[from](state)

export const getWorlds = () => WORLDS.filter(isShown)

export const isInWorld = (tabId: TabId, worldId: WorldId): boolean =>
  TABS.some(({ id, worlds }) => id === tabId && (worlds as readonly WorldId[]).includes(worldId))

/** Tabs come when they are needed. A garage has no use for subsidiaries. */
export const getTabs = (worldId: WorldId, state: GameState) =>
  TABS.filter((tab) => isShown(tab) && isInWorld(tab.id, worldId) && isNeeded(state, tab))

/** The tab that a world opens with. */
export const getHome = (worldId: WorldId, state: GameState): TabId =>
  getTabs(worldId, state)[0]?.id ?? 'wiki'

export const isOverview = (tabId: TabId): boolean => TABS.some((tab) => tab.id === tabId && 'isOverview' in tab)

export const getTabLabel = (tabId: TabId): string => TABS.find(({ id }) => id === tabId)?.label ?? tabId

/** The name of an exact place, for what sends the player there. */
export function getPageLabel({ tab, page }: Destination): string {
  const { pages = [] }: TabDefinition = TABS.find(({ id }) => id === tab) ?? TABS[0]
  const name = pages.find(({ id }) => id === page)?.label
  return name ? `${getTabLabel(tab)}, ${name}` : getTabLabel(tab)
}

interface Page<Tab extends TabId> extends PageDefinition {
  id: PageId<Tab>
}

/** The subtabs that a tab has now in this world. None for a tab that is one page. */
export function getPages<Tab extends TabId>(tabId: Tab, worldId: WorldId, state: GameState): readonly Page<Tab>[] {
  const tab: TabDefinition | undefined = TABS.find(({ id }) => id === tabId)
  const pages = (tab?.pages ?? []) as readonly Page<Tab>[]
  return pages.filter((page) => isShown(page) && isNeeded(state, page) && (page.worlds?.includes(worldId) ?? true))
}

/** Whether the player can go there now. A tab or subtab may be switched off, or not needed yet. */
export const isPlaceThere = (state: GameState, worldId: WorldId, { tab, page }: Destination): boolean =>
  getTabs(worldId, state).some(({ id }) => id === tab) &&
  (page === undefined || getPages(tab, worldId, state).some(({ id }) => id === page))

/** The names of all tabs of all worlds that are there now. */
export const getTabLabels = (): Partial<Record<TabId, string>> =>
  Object.fromEntries(TABS.filter(isShown).map(({ id, label }) => [id, label]))

/** Where to go for a tab: it stays in this world if the tab is part of it. */
export const findWorld = (tabId: TabId, current: WorldId): WorldId =>
  getWorlds().find(({ id }) => id === current && isInWorld(tabId, id))?.id ??
  getWorlds().find(({ id }) => isInWorld(tabId, id))?.id ??
  current
