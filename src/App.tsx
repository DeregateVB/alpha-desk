import { useState, type ReactNode } from 'react'
import { AutomationTab } from './components/AutomationTab'
import { MarketTab } from './components/MarketTab'
import { NewsTab } from './components/NewsTab'
import { NewsTicker } from './components/NewsTicker'
import { OfficeTab } from './components/OfficeTab'
import { StaffTab } from './components/StaffTab'
import { TopHud } from './components/TopHud'
import type { GameSnapshot } from './engine/store'
import { useGame } from './hooks/useGame'

interface Tab {
  id: string
  label: string
  render: (snapshot: GameSnapshot) => ReactNode
}

const TABS: readonly [Tab, ...Tab[]] = [
  { id: 'market', label: 'Market & ETFs', render: (snapshot) => <MarketTab snapshot={snapshot} /> },
  { id: 'news', label: 'News', render: (snapshot) => <NewsTab snapshot={snapshot} /> },
  { id: 'staff', label: 'Staff', render: (snapshot) => <StaffTab snapshot={snapshot} /> },
  {
    id: 'automation',
    label: 'Automation',
    render: (snapshot) => <AutomationTab snapshot={snapshot} />,
  },
  { id: 'office', label: 'Office & Gear', render: (snapshot) => <OfficeTab snapshot={snapshot} /> },
]

export function App() {
  const snapshot = useGame()
  const [activeId, setActiveId] = useState(TABS[0].id)
  const active = TABS.find((tab) => tab.id === activeId) ?? TABS[0]

  return (
    <>
      <TopHud snapshot={snapshot} />
      <div className="mx-auto max-w-7xl px-4 pb-10">
        <NewsTicker snapshot={snapshot} onOpen={() => setActiveId('news')} />
        <nav aria-label="Sections" className="mb-5 flex overflow-x-auto border-b border-line">
          {TABS.map((tab) => (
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
        <main>{active.render(snapshot)}</main>
      </div>
    </>
  )
}
