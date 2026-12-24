import type { ReactNode } from 'react'
import type { TabId, WorldId } from '../data/tabs'
import type { GameSnapshot } from '../engine/store'
import { getTabLabels } from '../engine/worlds'
import type { TopicId } from '../help'
import { AutomationTab } from './AutomationTab'
import { CompaniesTab } from './CompaniesTab'
import { FactoryTab } from './FactoryTab'
import { FirmTab } from './FirmTab'
import { FundTab } from './FundTab'
import { GemsTab } from './GemsTab'
import { MarketTab } from './MarketTab'
import { MaterialsTab } from './MaterialsTab'
import { NewsTab } from './NewsTab'
import { OfficeTab } from './OfficeTab'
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
  market: (snapshot, { openCompany }) => <MarketTab snapshot={snapshot} onOpenCompany={openCompany} />,
  firm: (snapshot, navigation) => <FirmTab snapshot={snapshot} navigation={navigation} />,
  gems: (snapshot) => <GemsTab snapshot={snapshot} />,
  fund: (snapshot) => <FundTab snapshot={snapshot} />,
  staff: (snapshot, navigation) => <StaffTab snapshot={snapshot} navigation={navigation} />,
  automation: (snapshot) => <AutomationTab snapshot={snapshot} />,
  office: (snapshot) => <OfficeTab snapshot={snapshot} />,
  factory: (snapshot, { openCompany }) => <FactoryTab snapshot={snapshot} onOpenCompany={openCompany} />,
  team: (snapshot) => <TeamTab snapshot={snapshot} />,
  subsidiaries: (snapshot) => <SubsidiariesTab snapshot={snapshot} />,
  materials: (snapshot) => <MaterialsTab snapshot={snapshot} />,
  companies: (snapshot, { companyId, openCompany }) => (
    <CompaniesTab snapshot={snapshot} companyId={companyId} onOpen={openCompany} />
  ),
  news: (snapshot, { world }) => <NewsTab snapshot={snapshot} world={world} />,
  wiki: (snapshot, { topicId, openTopic, openTab }) => (
    <WikiTab snapshot={snapshot} topicId={topicId} tabLabels={getTabLabels()} onOpen={openTopic} onOpenTab={openTab} />
  ),
}
