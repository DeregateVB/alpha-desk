import type { ReactNode } from 'react'
import type { TabId, WorldId } from '../data/tabs'
import type { GameSnapshot } from '../engine/store'
import { getTabLabels } from '../engine/worlds'
import type { TopicId } from '../help'
import { AutomationTab } from './AutomationTab'
import { CompaniesTab } from './CompaniesTab'
import { DepotTab } from './DepotTab'
import { FactoryTab } from './FactoryTab'
import { FirmTab } from './FirmTab'
import { MarketTab } from './MarketTab'
import { MaterialsTab } from './MaterialsTab'
import { NewsTab } from './NewsTab'
import { OfficeTab } from './OfficeTab'
import { Overview } from './Overview'
import { StaffTab } from './StaffTab'
import { SubsidiariesTab } from './SubsidiariesTab'
import { TeamTab } from './TeamTab'
import { WikiTab } from './WikiTab'

/** Where in a tab to go. */
export interface Place {
  /** A subtab. Without it, the one that was open last. */
  page?: string
  /** Who or what to show there. Needs `page`. Null: the list. */
  picked?: string | null
}

/** What a tab may do outside itself. */
export interface Navigation {
  /** The one that is open. A tab of every world shows only what belongs to it. */
  world: WorldId
  /** The company that is looked up. Null: the list. */
  companyId: string | null
  /** Shows the page of a company from anywhere, or the list for null. */
  openCompany: (id: string | null) => void
  /** The page of the wiki. Null: the first one. */
  topicId: TopicId | null
  openTopic: (id: TopicId) => void
  /** Also changes the world if the tab is in the other one. */
  openTab: (id: TabId, place?: Place) => void
  /** The open subtab. Null for a tab without any. */
  pageId: string | null
  /** Who or what is picked in the list of this page. */
  pickedId: string | null
  pick: (id: string | null) => void
}

/** What each tab of `data/tabs.ts` shows. */
export const SCREENS: Record<TabId, (snapshot: GameSnapshot, navigation: Navigation) => ReactNode> = {
  overview: (snapshot, navigation) => <Overview snapshot={snapshot} navigation={navigation} />,
  depot: (snapshot, navigation) => <DepotTab snapshot={snapshot} navigation={navigation} />,
  market: (snapshot, navigation) => <MarketTab snapshot={snapshot} navigation={navigation} />,
  firm: (snapshot, navigation) => <FirmTab snapshot={snapshot} navigation={navigation} />,
  staff: (snapshot, navigation) => <StaffTab snapshot={snapshot} navigation={navigation} />,
  automation: (snapshot, navigation) => <AutomationTab snapshot={snapshot} navigation={navigation} />,
  office: (snapshot, navigation) => <OfficeTab snapshot={snapshot} navigation={navigation} />,
  group: (snapshot, navigation) => <Overview snapshot={snapshot} navigation={navigation} />,
  factory: (snapshot, navigation) => <FactoryTab snapshot={snapshot} navigation={navigation} />,
  team: (snapshot, navigation) => <TeamTab snapshot={snapshot} navigation={navigation} />,
  subsidiaries: (snapshot, navigation) => <SubsidiariesTab snapshot={snapshot} navigation={navigation} />,
  materials: (snapshot, navigation) => <MaterialsTab snapshot={snapshot} navigation={navigation} />,
  companies: (snapshot, { companyId, openCompany }) => (
    <CompaniesTab snapshot={snapshot} companyId={companyId} onOpen={openCompany} />
  ),
  news: (snapshot, navigation) => <NewsTab snapshot={snapshot} navigation={navigation} />,
  wiki: (snapshot, { topicId, openTopic, openTab }) => (
    <WikiTab snapshot={snapshot} topicId={topicId} tabLabels={getTabLabels()} onOpen={openTopic} onOpenTab={openTab} />
  ),
}
