import { TABS, WORLDS, type Destination, type PageDefinition, type PageId, type TabDefinition, type TabId, type WorldId } from '../data/tabs'
import type { GameState } from '../types/game'
import { getMainCompany } from './factory'
import { isFeatureOn } from './switches'
import type { FeatureId } from '../data/features'

/** Which worlds and tabs there are now, and which tab belongs where. */

const isShown = (entry: { id: string; feature?: FeatureId }): boolean => !entry.feature || isFeatureOn(entry.feature)

export const getWorlds = () => WORLDS.filter(isShown)

export const isInWorld = (tabId: TabId, worldId: WorldId): boolean =>
  TABS.some(({ id, worlds }) => id === tabId && (worlds as readonly WorldId[]).includes(worldId))

/** Tabs come when they are needed. A garage has no use for subsidiaries. */
export const getTabs = (worldId: WorldId, state: Pick<GameState, 'companies'>) =>
  TABS.filter(
    (tab) =>
      isShown(tab) &&
      isInWorld(tab.id, worldId) &&
      !('needsFactory' in tab && !getMainCompany(state)),
  )

/** The tab that a world opens with. */
export const getHome = (worldId: WorldId, state: Pick<GameState, 'companies'>): TabId =>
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
export function getPages<Tab extends TabId>(tabId: Tab, worldId: WorldId): readonly Page<Tab>[] {
  const tab: TabDefinition | undefined = TABS.find(({ id }) => id === tabId)
  const pages = (tab?.pages ?? []) as readonly Page<Tab>[]
  return pages.filter((page) => isShown(page) && (page.worlds?.includes(worldId) ?? true))
}

/** Whether the player can go there now. A tab or subtab may be switched off, or not needed yet. */
export const isPlaceThere = (state: Pick<GameState, 'companies'>, worldId: WorldId, { tab, page }: Destination): boolean =>
  getTabs(worldId, state).some(({ id }) => id === tab) &&
  (page === undefined || getPages(tab, worldId).some(({ id }) => id === page))

/** The names of all tabs of all worlds that are there now. */
export const getTabLabels = (): Partial<Record<TabId, string>> =>
  Object.fromEntries(TABS.filter(isShown).map(({ id, label }) => [id, label]))

/** Where to go for a tab: it stays in this world if the tab is part of it. */
export const findWorld = (tabId: TabId, current: WorldId): WorldId =>
  getWorlds().find(({ id }) => id === current && isInWorld(tabId, id))?.id ??
  getWorlds().find(({ id }) => isInWorld(tabId, id))?.id ??
  current
