import { useState, type ReactNode } from 'react'
import { AfkPanel } from './components/AfkPanel'
import { AutomationTab } from './components/AutomationTab'
import { Briefing } from './components/Briefing'
import { CompaniesTab } from './components/CompaniesTab'
import { DevSwitches } from './components/DevSwitches'
import { FactoryTab } from './components/FactoryTab'
import { FindNotice } from './components/FindNotice'
import { FirstHire } from './components/FirstHire'
import { FirmTab } from './components/FirmTab'
import { FundTab } from './components/FundTab'
import { GemsTab } from './components/GemsTab'
import { HintLayer } from './components/HintLayer'
import { JustHappened } from './components/JustHappened'
import { MarketTab } from './components/MarketTab'
import { MaterialsTab } from './components/MaterialsTab'
import { NewsTab } from './components/NewsTab'
import { NewsTicker } from './components/NewsTicker'
import { OfficeTab } from './components/OfficeTab'
import { RescueBanner } from './components/RescueBanner'
import { StaffTab } from './components/StaffTab'
import { SubsidiariesTab } from './components/SubsidiariesTab'
import { TopHud } from './components/TopHud'
import { WikiTab } from './components/WikiTab'
import { getAfkView } from './engine/afk'
import { isDevMode } from './engine/devMode'
import { isFeatureOn } from './engine/switches'
import type { FeatureId } from './data/features'
import type { GameSnapshot } from './engine/store'
import type { TopicId } from './help'
import { useGame } from './hooks/useGame'
import type { TabId } from './types/game'

/** What a tab may do outside itself. */
interface Navigation {
  /** The company that is looked up. Null: the list. */
  companyId: string | null
  /** Shows the page of a company from anywhere, or the list for null. */
  openCompany: (id: string | null) => void
  /** The page of the wiki. Null: the first one. */
  topicId: TopicId | null
  openTopic: (id: TopicId) => void
  openTab: (id: TabId) => void
}

interface Tab {
  id: TabId
  label: string
  /** Hidden while this is switched off. */
  feature?: FeatureId
  render: (snapshot: GameSnapshot, navigation: Navigation) => ReactNode
}

const TABS: readonly [Tab, ...Tab[]] = [
  {
    id: 'market',
    label: 'Market & ETFs',
    render: (snapshot, { openCompany }) => (
      <MarketTab snapshot={snapshot} onOpenCompany={openCompany} />
    ),
  },
  {
    id: 'companies',
    label: 'Companies',
    render: (snapshot, { companyId, openCompany }) => (
      <CompaniesTab snapshot={snapshot} companyId={companyId} onOpen={openCompany} />
    ),
  },
  { id: 'firm', label: 'My Firm', render: (snapshot) => <FirmTab snapshot={snapshot} /> },
  { id: 'gems', feature: 'hiddenGems', label: 'Hidden Gems', render: (snapshot) => <GemsTab snapshot={snapshot} /> },
  { id: 'factory', feature: 'ownCompany', label: 'My Company', render: (snapshot, { openCompany }) => <FactoryTab snapshot={snapshot} onOpenCompany={openCompany} /> },
  { id: 'subsidiaries', feature: 'subsidiaries', label: 'Subsidiaries', render: (snapshot) => <SubsidiariesTab snapshot={snapshot} /> },
  { id: 'materials', feature: 'materials', label: 'Materials', render: (snapshot) => <MaterialsTab snapshot={snapshot} /> },
  { id: 'fund', feature: 'hedgeFund', label: 'My Fund', render: (snapshot) => <FundTab snapshot={snapshot} /> },
  { id: 'news', label: 'News', render: (snapshot) => <NewsTab snapshot={snapshot} /> },
  { id: 'staff', label: 'Staff', render: (snapshot) => <StaffTab snapshot={snapshot} /> },
  {
    id: 'automation',
    feature: 'automation',
    label: 'Automation',
    render: (snapshot) => <AutomationTab snapshot={snapshot} />,
  },
  { id: 'office', label: 'Office & Gear', render: (snapshot) => <OfficeTab snapshot={snapshot} /> },
  {
    id: 'wiki',
    label: 'Wiki',
    render: (snapshot, { topicId, openTopic, openTab }) => (
      <WikiTab snapshot={snapshot} topicId={topicId} tabLabels={TAB_LABELS} onOpen={openTopic} onOpenTab={openTab} />
    ),
  },
]

const TAB_LABELS = Object.fromEntries(TABS.map(({ id, label }) => [id, label])) as Record<TabId, string>

export function App() {
  const snapshot = useGame()
  const [activeId, setActiveId] = useState<TabId>(TABS[0].id)
  const [companyId, setCompanyId] = useState<string | null>(null)
  const openCompany = (id: string | null) => {
    setCompanyId(id)
    setActiveId('companies')
  }
  const [topicId, setTopicId] = useState<TopicId | null>(null)
  const openTopic = (id: TopicId) => {
    setTopicId(id)
    setActiveId('wiki')
    window.scrollTo(0, 0)
  }
  const tabs = TABS.filter(({ feature }) => !feature || isFeatureOn(feature))
  const active = tabs.find((tab) => tab.id === activeId) ?? TABS[0]

  const afk = getAfkView(snapshot.state)
  if (afk) {
    return (
      <>
        <TopHud snapshot={snapshot} />
        <AfkPanel view={afk} />
        <HintLayer />
      </>
    )
  }

  return (
    <>
      <TopHud snapshot={snapshot} onOpenWiki={() => setActiveId('wiki')} />
      <div className="mx-auto max-w-7xl px-4 pb-10">
        <NewsTicker snapshot={snapshot} onOpen={() => setActiveId('news')} />
        <JustHappened snapshot={snapshot} onOpenTab={setActiveId} />
        <FindNotice snapshot={snapshot} onOpen={() => setActiveId('gems')} />
        <RescueBanner snapshot={snapshot} />
        <FirstHire snapshot={snapshot} />
        <Briefing snapshot={snapshot} tabLabels={TAB_LABELS} onOpenTab={setActiveId} />
        <nav aria-label="Sections" className="mb-5 flex overflow-x-auto border-b border-line">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-current={tab.id === active.id ? 'page' : undefined}
              onClick={() => setActiveId(tab.id)}
              className={`border-b-2 px-4 py-3 text-sm whitespace-nowrap -outline-offset-2 ${
                tab.id === active.id
                  ? 'border-amber text-text'
                  : 'border-transparent text-muted hover:text-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>
        <main>{active.render(snapshot, { companyId, openCompany, topicId, openTopic, openTab: setActiveId })}</main>
        {isDevMode() && <DevSwitches />}
      </div>
      <HintLayer onOpenTopic={openTopic} />
    </>
  )
}
